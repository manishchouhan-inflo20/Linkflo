export const LEGAL_VERSIONS = {
  disclaimer: "1.0",
  privacy: "1.0",
};

export const disclaimerContent = {
  title: "Disclaimer",
  lastUpdated: "February 2026",
  sections: [
    {
      heading: "Entertainment Purpose Only",
      content: `LinkFlo is provided for entertainment and informational purposes only. The glyph-based URL shortening and secret messaging features are designed to offer a fun, visual way to share links and messages.

This service is not intended for critical communications, legal notices, or situations where message delivery is essential. We make no guarantees about the availability, reliability, or permanence of shortened links or secret messages.`,
    },
    {
      heading: "No Warranty",
      content: `LinkFlo is provided "as is" without warranty of any kind, express or implied. We do not guarantee that:

- The service will be uninterrupted or error-free
- Shortened links will remain active indefinitely
- Secret messages will be delivered or remain accessible
- The encryption used for secret messages meets any specific security standard

Use of this service is at your own risk.`,
    },
    {
      heading: "Limitation of Liability",
      content: `Under no circumstances shall LinkFlo, its creators, or affiliates be liable for any direct, indirect, incidental, special, or consequential damages arising from:

- Use or inability to use the service
- Loss of data or messages
- Unauthorized access to your content
- Any other matter relating to the service

You agree to use this service responsibly and in compliance with all applicable laws.`,
    },
    {
      heading: "User Responsibility",
      content: `You are solely responsible for:

- The content you share through shortened links
- The messages you send using secret glyphs
- Ensuring your use complies with local laws and regulations
- Keeping your access credentials secure

LinkFlo does not endorse or verify any content shared through our service.`,
    },
    {
      heading: "Secret Message Disclaimer",
      content: `The secret glyph messaging feature uses client-side encryption for privacy. However:

- We cannot guarantee absolute security of any encrypted communication
- Self-destruct features are best-effort and may not work in all scenarios
- Recipients may screenshot or copy decrypted messages
- Loss of the decryption key (URL fragment) means permanent loss of message access

Do not use this feature for highly sensitive communications where security is critical.`,
    },
  ],
};

export const privacyContent = {
  title: "Privacy Policy",
  lastUpdated: "February 2026",
  sections: [
    {
      heading: "Information We Collect",
      content: `We collect minimal information necessary to provide the service:

**Account Information**: If you sign in, we receive your name, email, and profile picture from Replit authentication.

**Usage Data**: We track anonymous usage statistics such as which symbol sets are popular and general service usage patterns.

**Content**: When you create shortened links, we store the original URL and generated glyph sequence. For secret messages, we store only the encrypted payload - we cannot read your messages.`,
    },
    {
      heading: "How We Use Information",
      content: `We use collected information to:

- Provide and maintain the LinkFlo service
- Improve and optimize user experience
- Generate anonymous usage analytics
- Communicate service updates if you've consented`,
    },
    {
      heading: "Data Storage & Security",
      content: `Your data is stored securely using industry-standard practices:

- Database hosted on PostgreSQL with encryption at rest
- HTTPS encryption for all data in transit
- Secret messages use client-side AES-256-GCM encryption
- Decryption keys never touch our servers (stored in URL fragment only)`,
    },
    {
      heading: "Data Retention",
      content: `- **Shortened Links**: Stored until you delete them or service termination
- **Secret Messages**: Automatically deleted based on your chosen expiration settings (time-based or view-based)
- **Account Data**: Retained while your account is active; deleted upon request`,
    },
    {
      heading: "Third-Party Services",
      content: `We use the following third-party services:

- **Replit**: Authentication and hosting
- **Neon**: PostgreSQL database hosting

Each third-party service has its own privacy policy governing how they handle data.`,
    },
    {
      heading: "Your Rights",
      content: `You have the right to:

- Access your personal data
- Request correction of inaccurate data
- Request deletion of your data
- Withdraw consent at any time
- Export your data in a portable format

To exercise these rights, contact us through the Replit platform.`,
    },
    {
      heading: "Cookies & Local Storage",
      content: `We use cookies and local storage for:

- Session management and authentication
- Remembering your theme preference
- Storing consent acknowledgment
- Basic analytics (if consented)

You can disable cookies in your browser, but some features may not work properly.`,
    },
    {
      heading: "Children's Privacy",
      content: `LinkFlo is not intended for children under 13. We do not knowingly collect personal information from children. If you believe a child has provided us with personal data, please contact us for removal.`,
    },
    {
      heading: "Changes to This Policy",
      content: `We may update this privacy policy from time to time. Changes will be posted on this page with an updated revision date. Continued use of the service after changes constitutes acceptance of the new policy.`,
    },
    {
      heading: "Contact",
      content: `For privacy-related questions or concerns, please contact us through the Replit platform where LinkFlo is hosted.`,
    },
  ],
};
