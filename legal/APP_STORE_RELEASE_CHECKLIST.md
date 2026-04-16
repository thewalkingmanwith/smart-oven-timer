# App Store Legal Checklist

Effective review date: `2026-04-09`

This project now includes:

- In-app privacy notice / KVKK aydinlatma metni
- In-app user agreement and safety disclaimer
- Local record of privacy-notice display and agreement acceptance version/date
- Notification permission request delayed until after the legal flow

Items still required before a production store release:

1. Publish a public privacy policy URL.
The in-app notice is useful, but Google Play normally expects a privacy policy that is publicly accessible from the store listing and, when relevant, from inside the app.

2. Add real controller / developer contact details.
Use a real support or privacy email address and, if available, a website/contact form.

3. Complete the Google Play Data safety form so it matches the app exactly.
For this codebase, current implementation appears to store settings locally and use local notifications. Re-check before release if analytics, crash reporting, auth, ads, or remote APIs are added.

4. Review KVKK / consumer-law text with a Turkish lawyer before commercial release.
The app includes a practical disclaimer and privacy notice, but legal validity depends on the business model, distribution method, and final published identity/contact information.

5. Update legal version numbers when texts change.
Current versions are managed in `legal/legalConfig.js`.

Official references used for this pass:

- KVKK institution updates page for the disclosure-notice regulation:
  [kvkk.gov.tr](https://www.kvkk.gov.tr/Icerik/5444/28-4-2019-tarih-ve-30758-sayili-Resmi-Gazete-de-Yayinlanan-Mevzuat-Degisiklikleri)
- Google Play Developer Programme Policy:
  [support.google.com](https://support.google.com/googleplay/android-developer/answer/16543315?hl=en-GB_in&rd=2&visit_id=638920297341909860-1200043356)
- Google Play Data safety overview:
  [support.google.com](https://support.google.com/googleplay/answer/11416267?hl=en&p=data-safety)

Notes:

- If you later add analytics, crash reporting, cloud sync, sign-in, ads, or backend APIs, both the privacy text and the Play Data safety answers must be revised.
- If you later process personal data beyond local device settings, additional KVKK obligations may arise depending on the final release setup.
