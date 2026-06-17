# 🔐 ShopSafe — Web Application Penetration Test

> **Grey-Box VAPT | Cyber Kill Chain | OWASP A01:2021 | Burp Suite | Nmap | Gobuster**

A full end-to-end penetration test conducted against a deliberately vulnerable e-commerce web application. This assessment demonstrates how a low-privilege authenticated attacker can escalate to full administrative control through a chain of broken access control vulnerabilities — resulting in account takeover, backdoor persistence, and bulk data exfiltration of 101 user records.

---

## ⚠️ Disclaimer

This penetration test was conducted exclusively within a **controlled local laboratory environment** against a deliberately vulnerable application built for security research purposes. No real-world systems, live infrastructure, or third-party data were involved at any point. All testing activities were authorised and contained within the defined scope.

---

## 🎯 Assessment Overview

| Field | Details |
|---|---|
| **Testing Approach** | Grey-Box VAPT |
| **Methodology** | Cyber Kill Chain (7 Phases) |
| **Frameworks** | OWASP Top 10, MITRE ATT&CK, CWE |
| **Tools** | Burp Suite, Nmap, Gobuster, curl |
| **Vulnerabilities Found** | 6 (4 Critical, 2 High) |
| **Attack Outcome** | Full admin takeover + data exfiltration |
| **All Mitigated** | ✅ Yes — verified through retesting |

---

## 🕵️ Phase 1 — Reconnaissance

A ping sweep was conducted across the subnet using Nmap to identify all live hosts, followed by full port and service enumeration.

```bash
nmap -sn 192.168.1.0/24
nmap -sS -sV 192.168.1.64 192.168.1.65 192.168.1.69
```

**Findings:**
- Target identified at `192.168.1.65:3000` running Node.js/Express
- HTTP banner grabbing via `curl -I` revealed `X-Powered-By: Express` and exposed session cookie configuration (`connect.sid`, HttpOnly only — no Secure flag)

![Nmap Host Discovery](screenshots/nmap_ping.png)
![HTTP Banner Grabbing](screenshots/banner_grab.png)

### Directory & Endpoint Enumeration

Gobuster was used to brute-force hidden application routes using the SecLists common wordlist.

```bash
gobuster dir -u http://192.168.1.65:3000 -w ~/common.txt -t 50
```

**Discovered endpoints:**
| Endpoint | Status | Significance |
|---|---|---|
| `/admin` | 302 | Admin panel — redirect only |
| `/forgot-password` | 200 | Password reset functionality |
| `/dashboard` | 302 | Authenticated dashboard |
| `/orders` | 302 | Order management |

![Gobuster Endpoint Discovery](screenshots/gobuster.png)
![Burp Suite HTTP History](screenshots/burp_history.png)

---

## ⚔️ Phase 2 — Weaponization

Three exploitable attack vectors were identified through reconnaissance findings:

- **Information disclosure** via `/api/orders/1` leaking a Base64-encoded internal admin reference (`processed_by_ref`)
- **IDOR vulnerability** in `/api/users/:ref/profile` — no ownership validation
- **Predictable password reset tokens** exposed directly in API responses

---

## 🚪 Phase 3 — Delivery (Initial Access)

A low-privilege customer session was established using known test credentials (`john.walker14@gmail.com`) to simulate an authenticated but non-administrative attacker.

![Login and Initial Access](screenshots/login.png)
![Customer Dashboard](screenshots/dashboard.png)

---

## 💥 Phase 4 — Exploitation

### Stage A — Information Disclosure

Accessing `/api/orders/1` as a low-privilege user returned an internal Base64 field (`processed_by_ref: dXNlcl8x`) belonging to the admin account. Decoding this in the terminal revealed the admin's internal user identifier.

![Information Disclosure via Orders API](screenshots/info_disclosure.png)
![Terminal Base64 Decode](screenshots/base64_decode.png)

### Stage B — IDOR: Admin Profile Access

Using the decoded reference, the admin's full profile was accessed via `/api/users/dxNICx8x/profile` — confirming the target identity, email address, and role.

```
GET /api/users/dxNICx8x/profile
→ 200 OK: {"name": "Alice Johnson", "email": "alice.johnson@gmail.com", "role": "admin"}
```

![IDOR Admin Profile Disclosure](screenshots/idor_profile.png)

### Stage C — Weak Password Reset Token Exploitation

The password reset workflow issued sequential Base64-encoded tokens with no expiry and exposed them directly in the API response body. The token was decoded, loaded in the browser, and the admin password was reset without email verification.

![Forgot Password Request](screenshots/forgot_password.png)
![Token Exposed in Burp Response](screenshots/token_exposed.png)
![Token Decoded in Terminal](screenshots/token_decoded.png)
![Password Reset Confirmation](screenshots/password_reset.png)

### Stage D — Administrative Account Takeover

Using the reset admin credentials, full access to the admin dashboard was achieved — exposing 101 users, 250 orders, and $62,620.05 in revenue data.

![Admin Login](screenshots/admin_login.png)
![Admin Dashboard Takeover](screenshots/admin_dashboard.png)

---

## 🔗 Vulnerability Chain — Daisy Chaining

No single vulnerability caused the compromise. Four individually low-to-medium severity weaknesses were chained across all 7 Kill Chain phases:

```
Information Disclosure (/api/orders/1)
        ↓
    Leaked Base64 admin reference
        ↓
IDOR (/api/users/:ref/profile)
        ↓
    Confirmed admin identity + email
        ↓
Weak Password Reset Token
        ↓
    Admin account taken over
        ↓
Missing RBAC (/admin/*)
        ↓
    Full admin access + backdoor + data exfiltration
```

| Step | Vulnerability | Outcome |
|---|---|---|
| 1 | Information Disclosure | Obtained internal admin Base64 reference |
| 2 | IDOR on profile endpoint | Confirmed admin identity and email |
| 3 | Weak password reset token | Reset admin password without email access |
| 4 | Missing RBAC on /admin | Full administrative dashboard access |
| 5 | Missing RBAC on /admin/create-backdoor | Persistent backdoor admin account created |
| 6 | Missing RBAC on /admin/export/users | 101 customer records exfiltrated |
| 7 | Missing RBAC on /admin/export/orders | 250 order records exfiltrated |

---

## 👻 Phase 5 — Installation (Persistence)

A hidden endpoint (`/admin/create-backdoor`) was accessed to silently create a secondary administrator account, ensuring persistent access independent of the compromised account.

![Backdoor Account Creation](screenshots/backdoor.png)

---

## 🖥️ Phase 6 — Command & Control

The admin dashboard itself served as the attacker's C2 interface. All activity appeared as legitimate admin traffic in server logs — leaving no forensic anomaly detectable without application-level audit logging.

---

## 📤 Phase 7 — Action on Objectives (Data Exfiltration)

Privileged export endpoints were accessed to download all platform data in bulk.

```
GET /admin/export/users  → 101 customer records (name, email, address, role)
GET /admin/export/orders → 250 order records ($62,620.05 total revenue)
```

![User Data Exfiltration](screenshots/exfil_users.png)
![Order Data Exfiltration](screenshots/exfil_orders.png)

---

## 🛡️ OWASP & MITRE ATT&CK Mapping

| Vulnerability | OWASP | CWE | MITRE ATT&CK |
|---|---|---|---|
| IDOR | A01:2021 — Broken Access Control | CWE-639 | T1078 Valid Accounts |
| Information Disclosure | A01:2021 — Broken Access Control | CWE-200 | T1590 Gather Victim Info |
| Weak Password Reset | A07:2021 — Auth Failures | CWE-640 | T1110 Brute Force |
| Missing RBAC | A01:2021 — Broken Access Control | CWE-284 | TA0004 Privilege Escalation |
| Data Exfiltration | A01:2021 — Broken Access Control | CWE-284 | TA0010 Exfiltration |

---

## 🔧 Mitigations Applied

All vulnerabilities were mitigated and verified through retesting. Switch to the [`secure` branch](../../tree/secure) to see the hardened application.

| Finding | Fix | Verified |
|---|---|---|
| IDOR on profile endpoint | Server-side ownership validation added | ✅ 403 Forbidden confirmed |
| Internal reference disclosure | `processed_by_ref` removed from all API responses | ✅ Field absent on retest |
| Weak password reset token | `crypto.randomBytes(32)` tokens with expiry | ✅ Token no longer in response |
| Missing RBAC on admin routes | `requireAdmin` middleware on all `/admin/*` routes | ✅ 403/404 confirmed |
| Unrestricted data export | `requireAdmin` enforced on export endpoints | ✅ 401 on retest |

---

## 🛠️ Tools Used

| Tool | Purpose |
|---|---|
| **Burp Suite Community** | HTTP interception, request manipulation, evidence capture |
| **Nmap** | Host discovery, port scanning, service enumeration |
| **Gobuster** | Directory and endpoint brute-forcing |
| **curl** | HTTP banner grabbing, technology fingerprinting |

---

## 📁 Repository Structure

```
main branch   → Vulnerable application (attack surface)
secure branch → Hardened application (all mitigations applied)
```

👉 [View the secure branch →](../../tree/secure)

---

## 👤 Author

**Biplav Bhandari**
CCNA Certified | Cybersecurity & Networking
Kathmandu, Nepal
[github.com/biplavbhandari](https://github.com/biplavbhandari)
