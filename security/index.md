# Security at ampee

ampee connects to your car, your solar system and your charger, so we take the access you give us seriously. This page explains how we protect it, how we find and fix security problems, how to report one to us, and what we do if something goes wrong.

Published 2026-12-18.

Source: https://ampee.io/security/

## How we protect your account and data

- No ampee passwords. You sign in with Google or Apple, or with a one-time code we email you, and connect your Tesla separately. Sessions use signed tokens that we can revoke, and on the web they are kept in secure cookies that page scripts can't read.
- Credentials are encrypted twice. Vehicle tokens, inverter and energy-monitor credentials, and charger tokens are encrypted by our application before they are stored, on top of encryption at rest for the whole database. For Tesla we use Tesla's own Fleet API sign-in, so we never see your Tesla password, and you can remove ampee's access at any time from Tesla's Third-Party Apps page.
- A locked-down cloud. ampee runs on Amazon Web Services. Our database is not reachable from the internet, all traffic is encrypted with HTTPS (TLS 1.2 or newer), and a web application firewall with rate limiting sits in front of our API.
- No stored cloud keys in our build system. Our deploys and automated operations reach AWS with short-lived credentials, and each one gets its own narrowly scoped role.
- Payments stay with the payment providers. Stripe, Apple and Google Play handle your card details. We only store a subscription reference and your plan status.
- Diagnostics without your personal data. When the app hits an error we capture a diagnostic report, and any screen replay is masked so it doesn't show your text, location or images.

Our [Privacy Policy](https://api.ampee.io/privacy) lists exactly what we collect and who we share it with.

## Vulnerability management

### How we find issues

- Every change to our backend runs our automated test suite, and a deploy only goes ahead when the suite passes.
- We review our application code and our cloud configuration for security issues, and when a review finds a problem we fix it and add a test so it can't quietly come back.
- Error monitoring and uptime checks run around the clock, and our API's health is checked every minute.
- Reports from users and security researchers go straight to the team (see below).

### How we prioritize

We rank every issue by what it could mean for you. Anything that could expose your data or give someone control of your car or charger comes first and is fixed before other work. Lower-risk issues are scheduled into our regular releases.

### How we patch

Fixes go through the same tested, automated pipeline as every other change. Each release is pinned to an exact build, so we can roll back in minutes if a change misbehaves. Fixes to the mobile app go out as an over-the-air update where possible, so you get them without waiting for an app store release.

## Reporting a vulnerability

This section is ampee's vulnerability disclosure policy. It is also published in machine-readable form at [ampee.io/.well-known/security.txt](https://ampee.io/.well-known/security.txt).

If you think you've found a security issue in ampee, please email [support@ampee.io](mailto:support@ampee.io?subject=Security%20report) with "Security" in the subject line. It helps to include:

- what you found and where (a web address, an app screen, or the app version)
- the steps to reproduce it
- what you think the impact is

We'll let you know we've received your report and keep you updated while we work on it. While you look into an issue, please:

- only use your own account, and don't access, change or delete anyone else's data
- don't do anything that could disrupt the service or anyone's charging
- give us a reasonable chance to fix the issue before you share it publicly

## Incident response

If something goes wrong, here's what we do.

- Detect. Error monitoring, uptime checks and automated watchers alert us to error spikes and unexpected changes. A health check also looks at each account in the background, so we often spot a problem before you do.
- Contain. We stop the problem from spreading. Depending on what happened, that can mean rolling back to the last good release, blocking traffic at our firewall, signing out affected sessions, or rotating keys and credentials.
- Fix. We find the root cause, ship a tested fix, and add checks so the same problem is caught early next time.
- Notify. If your personal data or account was affected, we'll tell you directly by email without undue delay: what happened, what data was involved, what we've done, and anything you should do. We also notify regulators where the law requires it.
- Follow up. After every incident we review what happened and make the changes that stop it from happening again.

## Questions

For anything about security or your data, email [support@ampee.io](mailto:support@ampee.io).
