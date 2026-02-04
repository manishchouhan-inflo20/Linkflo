interface SafeBrowsingResponse {
  matches?: Array<{
    threatType: string;
    platformType: string;
    threat: { url: string };
    cacheDuration: string;
    threatEntryType: string;
  }>;
}

interface UrlSecurityResult {
  safe: boolean;
  threats: string[];
  message: string;
}

const SUSPICIOUS_PATTERNS = [
  /login.*\..*\..*\./i,
  /secure.*bank/i,
  /paypal.*(?!paypal\.com)/i,
  /amazon.*(?!amazon\.com|amazon\.co\.|amazonaws\.com)/i,
  /microsoft.*(?!microsoft\.com|live\.com|outlook\.com)/i,
  /apple.*(?!apple\.com|icloud\.com)/i,
  /google.*(?!google\.com|googleapis\.com|goo\.gl)/i,
  /facebook.*(?!facebook\.com|fb\.com)/i,
  /-login\./i,
  /-signin\./i,
  /-account\./i,
  /-verify\./i,
  /-secure\./i,
  /[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}/,
];

const BLOCKED_TLDS = [
  '.tk', '.ml', '.ga', '.cf', '.gq',
  '.xyz', '.top', '.work', '.click',
  '.link', '.loan', '.racing', '.win',
  '.download', '.stream', '.gdn',
];

const HIGH_RISK_KEYWORDS = [
  'phishing', 'malware', 'virus', 'trojan',
  'ransomware', 'hack', 'crack', 'warez',
  'keygen', 'exploit', 'botnet', 'scam',
];

export async function checkUrlSecurity(url: string): Promise<UrlSecurityResult> {
  const threats: string[] = [];
  
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();
    const fullUrl = url.toLowerCase();
    
    for (const pattern of SUSPICIOUS_PATTERNS) {
      if (pattern.test(hostname) || pattern.test(fullUrl)) {
        threats.push('Suspicious URL pattern detected');
        break;
      }
    }
    
    for (const tld of BLOCKED_TLDS) {
      if (hostname.endsWith(tld)) {
        threats.push(`High-risk domain extension (${tld})`);
        break;
      }
    }
    
    for (const keyword of HIGH_RISK_KEYWORDS) {
      if (fullUrl.includes(keyword)) {
        threats.push(`Contains high-risk keyword: ${keyword}`);
        break;
      }
    }
    
    if (urlObj.protocol !== 'https:' && urlObj.protocol !== 'http:') {
      threats.push('Invalid URL protocol');
    }
    
    if (hostname.includes('xn--')) {
      threats.push('Potential IDN homograph attack (punycode domain)');
    }
    
    const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    if (apiKey) {
      const safeBrowsingResult = await checkGoogleSafeBrowsing(url, apiKey);
      if (safeBrowsingResult.threats.length > 0) {
        threats.push(...safeBrowsingResult.threats);
      }
    }
    
  } catch (error) {
    threats.push('Invalid URL format');
  }
  
  if (threats.length > 0) {
    return {
      safe: false,
      threats,
      message: `URL failed security check: ${threats.join(', ')}`
    };
  }
  
  return {
    safe: true,
    threats: [],
    message: 'URL passed security checks'
  };
}

async function checkGoogleSafeBrowsing(url: string, apiKey: string): Promise<UrlSecurityResult> {
  const threats: string[] = [];
  
  try {
    const response = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client: {
            clientId: 'linkflo',
            clientVersion: '1.0.0'
          },
          threatInfo: {
            threatTypes: [
              'MALWARE',
              'SOCIAL_ENGINEERING',
              'UNWANTED_SOFTWARE',
              'POTENTIALLY_HARMFUL_APPLICATION'
            ],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [{ url }]
          }
        })
      }
    );
    
    if (response.ok) {
      const data: SafeBrowsingResponse = await response.json();
      if (data.matches && data.matches.length > 0) {
        for (const match of data.matches) {
          const threatLabel = formatThreatType(match.threatType);
          threats.push(`Google Safe Browsing: ${threatLabel}`);
        }
      }
    }
  } catch (error) {
    console.error('Google Safe Browsing API error:', error);
  }
  
  return {
    safe: threats.length === 0,
    threats,
    message: threats.length > 0 ? threats.join(', ') : 'Passed Safe Browsing check'
  };
}

function formatThreatType(threatType: string): string {
  const labels: Record<string, string> = {
    'MALWARE': 'Malware detected',
    'SOCIAL_ENGINEERING': 'Phishing/Social engineering detected',
    'UNWANTED_SOFTWARE': 'Unwanted software detected',
    'POTENTIALLY_HARMFUL_APPLICATION': 'Potentially harmful application'
  };
  return labels[threatType] || threatType;
}

export function isUrlFormatValid(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}
