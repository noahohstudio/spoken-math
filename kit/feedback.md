# How results get back

The page keeps everything in the browser it ran in. Nothing is sent anywhere unless someone chooses to send it. Pick
the path that fits how the session happens.

## In person, on your computer (no setup)

The simplest, and the best for sessions at school. People use your laptop; you press **Next person** between them. At
the end, **Log → Download your log** saves one file with everyone's formulas, marks and notes. Nothing leaves the
computer except the audio Chrome's speech recognizer sends to Google to turn into words.

## Someone tries it on their own (no setup)

Send them the link. When they're done: **Log → Copy a report**, then paste it into a text, an email or a DM to you. The
report has what they said, what was written, and what they marked. No account needed. Works today.

## An "Email it" button (needs your choice of address)

Put an address in `config.js` (`email: '…'`) and the Log sheet gains **Email it**, which opens their mail app with the
report filled in. The address becomes public on the page and in the repository, so you might use a school address or
a new one rather than your personal one. Changing it means a new push to the public page.

## A form (an outside service, your call)

Google Forms, Tally or Typeform would collect reports in one place, with a field to paste the report into. It means an
account with that service, and testers' reports stored there. Not set up; if you want one, make the form and the page
can link to it.

## GitHub issues (already there)

For testers with a GitHub account, **Open a GitHub issue** fills in the feedback form with their report.
