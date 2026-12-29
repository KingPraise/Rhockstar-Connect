# Google Play Store Listing Kit — Rhockstar Connect

## 1. Store Listing Copy
- **App Name (max 30 chars):** `Rhockstar Connect`
- **Short Description (max 80 chars):**
  `Network, discover jobs, join communities & build meaningful 18+ connections.`
- **Full Description (max 4,000 chars):**
  ```
  Rhockstar Connect brings your professional network, career growth, communities, and meaningful personal relationships together in one modern mobile experience.

  CONNECT & SHARE
  • Publish updates, stories, multi-photo posts, videos, and community polls.
  • Mention friends and colleagues with @handles and discover trending conversations.
  • Chat in real time through Direct Messages and topic-based Communities.
  • Receive instant push notifications with direct deep-linking to posts, chats, and profiles.

  CAREERS & OPPORTUNITIES
  • Discover curated Full-time, Remote, Part-time, Contract, and Internship roles.
  • View personalized skill match scores and apply in seconds with Quick Apply.
  • Employers can post vacancies, review applicants, mark roles as Filled, reopen, or delete listings directly from mobile.

  18+ DATING & MEANINGFUL RELATIONSHIPS
  • Strictly age-gated 18+ community backed by Date of Birth verification.
  • Location-aware discovery requiring State and City of residence.
  • Swipeable photo profiles, 15-second voice Vibe Check icebreakers, mutual match notifications, and instant messaging.

  SAFETY & CONTROL FIRST
  • Built-in reporting, blocking, and unblocking across Feed, Dating, Profiles, and Communities.
  • Customizable notification sound and vibration controls.
  • Self-service permanent account deletion available inside Settings & Safety at any time.
  ```
- **Category:** Social
- **Contact Email:** `support@rhockstarconnect.com`
- **Website:** `https://rhockstarconnect.com`
- **Privacy Policy URL:** `https://rhockstarconnect.com/privacy`
- **Account Deletion URL:** `https://rhockstarconnect.com/delete-account`

---

## 2. Generated Graphic Assets
- `play-store-assets/icon-512x512.png` — High-res Play Store Icon (`512×512`)
- `play-store-assets/feature-graphic-1024x500.png` — Play Store Feature Graphic (`1024×500`)
- *Still capture from a real Android device:* 4–8 phone screenshots (`1080×2400` or similar 9:16–9:20) covering Welcome, Feed, Dating, Jobs, Messages, and Profile.

---

## 3. Data Safety Form Answers (Google Play Console)
| Data Type | Collected | Shared | Purpose | Encrypted | User Can Delete |
| :--- | :---: | :---: | :--- | :---: | :---: |
| Name, Username, Email | Yes | No | App functionality, Account management | Yes (TLS) | Yes (`/delete-account`) |
| Date of Birth | Yes | No | Age verification (18+ Dating safety) | Yes (TLS) | Yes |
| Approximate Location (City/State) | Yes | No | Dating discovery & Job matching | Yes (TLS) | Yes |
| Photos, Videos, Audio | Yes | No | Posts, Dating profiles, Chat media (Cloudinary) | Yes (TLS) | Yes |
| Messages & Posts | Yes | No | App functionality | Yes (TLS) | Yes |
| Device / Push Token (FCM) | Yes | No | Push notifications | Yes (TLS) | Yes |

- **Data Encrypted in Transit:** Yes
- **Provides Account Deletion URL:** Yes (`https://rhockstarconnect.com/delete-account`)
- **Child Safety / Dating Age Gate:** Enforced via Date of Birth (`dob` < 18 blocked from Dating)

---

## 4. App Access (For Google Play Reviewers)
Create one dedicated non-admin test account (18+ DOB, City & State filled) before submitting, and paste its credentials under **Play Console → Policy → App content → App access**:
- **Email:** *(e.g. `reviewer@rhockstarconnect.com`)*
- **Password:** *(strong password created in Firebase Auth / Register flow)*
- **Instructions:** Sign in using Email & Password. Full access to Feed, Jobs, 18+ Dating, Messages, Notifications, Reporting, Blocking, and Account Deletion under Profile → Settings & Safety.

---

## 5. Digital Asset Links (`/.well-known/assetlinks.json`)
Once you generate your Android upload keystore and enroll in **Play App Signing**, copy the **SHA-256 certificate fingerprint** from **Play Console → Setup → App integrity** and replace `REPLACE_WITH_PLAY_STORE_RELEASE_SHA256_FINGERPRINT` in `public/.well-known/assetlinks.json`.
