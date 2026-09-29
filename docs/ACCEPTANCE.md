# V1 acceptance

Run on the intended deployment with two real people/accounts and real inboxes. Use a public meeting place and clearly label the acceptance-test hangout; cancel it afterward. Do not seed the live database.

- [ ] Both people sign up, receive email, verify, sign in, and create profiles.
- [ ] Unverified users cannot access profiles or hangouts through the API.
- [ ] Sign-out, session persistence after restart, and password reset work.
- [ ] Profile edits persist after reopening the app.
- [ ] One person creates a future hangout at a public place.
- [ ] The second finds it through location or manual area selection.
- [ ] The second joins; both see the updated attendance.
- [ ] Duplicate joins do not duplicate attendance; full hangouts cannot be overbooked.
- [ ] Leaving updates the count and removes the plan from the guest's profile.
- [ ] Only the host can cancel/remove guests; removed guests cannot rejoin.
- [ ] Cancelled/expired events disappear from discovery and cannot be joined.
- [ ] Public profiles show names/bios, never email addresses.
- [ ] Block/unblock hides profiles/hosted events in both directions and removes shared attendance.
- [ ] Reports reach the configured administrator; non-admins cannot read them.
- [ ] Administrator resolves reports and hides reported hangouts.
- [ ] Account deletion requires the password and removes the account and dependent content. Use a real account whose owner intends to delete it.
- [ ] Empty results, denied permissions, offline API, and expired sessions show understandable states.
- [ ] Check keyboard, date/time selection, back navigation, and text scaling on iOS and Android.
- [ ] Uptime and budget alerts reach the operator.

Automated tests cover database races, permissions, blocking, moderation, validation, expiry, and deletion. They do not prove email delivery, native device behavior, or successful cloud deployment.
