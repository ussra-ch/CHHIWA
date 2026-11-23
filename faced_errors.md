# Errors encountered in CHHIWA

Only observed errors are recorded here. Restaurant policies and unfinished features
are not errors. New entries are added during implementation and testing.

## Initial Git history was empty
Both the workspace and nested API repository had no commits. Saved the API
foundation and design exports in their respective repositories before coding.

## Protected workspace Git directory
Git could not create the outer repository's index lock in the sandbox. The
authorized commit succeeded through the approved elevated command.

## Pinterest reference could not be fetched
The web reader could not open the supplied pin. Opened it in PEN's browser and
inspected its available image instead.

## PEN screenshot requests timed out
The browser screenshot request exceeded its timeout. Used the reference image and
canvas screenshots to continue reviewing the design.

## PEN helpers did not survive execution calls
Functions defined in one design call were unavailable in the next. Included the
shared helpers in each execution and retried failed snippets using their edit IDs.

## PEN helper assignment syntax was invalid
A function-expression assignment was missing a semicolon. Corrected the failed
snippet; the failed operation had been rolled back.

## Unsupported PEN icon names
The selected icon library did not contain the requested help-circle icons.
Replaced them with an available book icon.

## Generated illustration had a white backdrop
The tajine illustration included an unwanted rectangle on the yellow hero.
Matched the background, then redesigned the hero on white with smaller accents.

## Hero image crop cut off the dish
A uniform crop enlarged the image vertically and clipped the plate. Used a crop
that preserved the full plate and verified the resulting screenshot.

## Docker was stopped and inaccessible in the sandbox
Initial database checks could not reach Docker. Started Docker and used approved
commands to access the local container and PostgreSQL service.

## Dependency installation could not reach npm
The restricted command could not resolve the npm registry. Re-ran installation
with approved network access.

## Health endpoint broke the starter controller test
The test module lacked the newly injected DatabaseService. Added a database mock
and a readiness assertion; the test passed.

## Invalid patch targeted one file twice
A patch tried to delete and add the same test file. Replaced it with a single
update patch.

## Formatter did not support Prisma or dotenv files
Prettier could not infer parsers for those file types. Formatted supported code
files separately; schema validation remains Prisma's responsibility.

## Linter reported DTO instance spreads
Spreading DTO instances triggered prototype-loss warnings. Used explicit fields
and plain-object test fixtures.

## npm audit could not resolve its endpoint
The sandboxed audit failed with a registry DNS error. The approved production
audit succeeded and reported no known production dependency vulnerabilities.

## Optional fields accepted explicit null
Class-validator's default optional behavior skipped null validation. Replaced it
with an undefined-only decorator and verified rejection in integration tests.

## Concurrent chatbot retry returned an outdated version
The replay response could use the version read before the competing turn
committed. Re-read the version and verified concurrent retries return one message
pair and the same updated version.

## Playwright expected a different Chromium revision
The installed test runner expected Chromium 1255, while this machine had revision
1243. Added support for an explicit `CHHIWA_BROWSER_EXECUTABLE` in test tooling.

## Chromium download exhausted local disk space
The matching browser download failed with ENOSPC. Stopped the retrying download
and reused the existing Chromium executable instead of deleting user files.

## System test setup used an outdated dotenv entry point
The first system run could not import `dotenv/lib/main.js` from the installed
package. Replaced the internal package path with Node's built-in environment-file
loader. This failure happened before any system test executed.

## Logout could override the next navigation
The first full order-to-staff system test exposed a race: the logout response
could redirect to the home page after the user had opened login. Clear local
credentials and navigate to login immediately, then await server revocation
without another redirect. The test now waits for the visible login state.

## Missing remote image displayed a broken picture
A system fixture used an unavailable example image URL. Removed its network
dependency and added a labeled mascot fallback for unavailable real menu photos.

## Backend lint flagged a redundant spread
The final baseline check reported an unnecessary object spread around the
conditional Observe startup options. Passed the options object directly; startup
behavior is unchanged.

## Staff editor could discard unexposed ingredient details
Review found that replacing an ingredient list from checkboxes alone could omit
stored quantities and units. Preserve those values for retained ingredients and
expose both vegetarian and vegan tags in the editor.

## Concurrent API builds collided during Prisma generation
The final API build and a system-suite startup both generated the same Prisma
client directory, causing EEXIST before the suite started. Run builds that write
the same generated directory sequentially; rerun the system suite after the
standalone build has completed.

## Local Docker engine stopped responding during demo data loading
Docker commands and its health endpoint hung, and PostgreSQL could not start a
seed transaction (P2028). Sandbox socket restrictions were retried with authorized
access, but the engine still timed out. Stopped the stalled task processes and
added a seed connection timeout. Loading and database verification remain pending
until Docker Desktop is restarted. Resolved on 16 November 2026: with user
authorization, terminated the unresponsive Docker processes and launched a fresh
engine. PostgreSQL became healthy, the pre-seed backup succeeded, and loading
created 20 menu items and 14 FAQs. A second run created zero duplicates; live
catalog filters and chatbot menu/FAQ retrieval passed.

## The menu reference’s motion was missing
The first menu update copied static cards but did not implement the video’s plate
transitions. Replaced row scrolling with a fixed stage, animated sliding/rotating
plates, crossfading backdrops and staggered text transitions, with swipe and
keyboard controls. Reduced-motion preferences skip these animations.

## Animation check inspected both transitioning cards too early
The browser test checked a single heading during the intentional overlap of the
outgoing and incoming cards, causing a strict locator error. Wait for the
transition to leave one visible card before checking its heading; separately
verify that animations are running during the transition.

## Preview recording expected a newer Playwright ffmpeg
Video recording expected revision 1013 while the installed encoder was revision
1011. Reusing the installed encoder through a temporary path did not produce a
recording file. Created a motion preview from browser-rendered animation frames
with the system ffmpeg instead, without downloading another encoder.

## Featured dishes on Accueil still used static cards
The motion initializer only found the carousel on La carte; the screenshot showed
Accueil, whose featured dishes still used the original grid. Reused the animated
stage on Accueil and added visible automatic cycling every 3.5 seconds while the
stage is in view. Both pages include pause/resume controls. Automatic movement
stops for reduced-motion preferences, hidden tabs and keyboard focus inside the
stage. The timer is cleared when navigating to another page.

## Full-width mobile hero backdrop exceeded its gutter
The smoother hero backdrop initially extended 24px on each side, while the mobile
page gutter is 22px. A viewport check caught the resulting horizontal overflow.
Matched the backdrop extension to the actual gutter.

## Pause-button edit used a duplicated relative path
An edit ran inside `chhiwa-web` but prefixed paths with `chhiwa-web/` again, causing
a file-not-found error before any edit. Corrected the paths and rebuilt successfully.

## Meals and drinks were hidden by the preview fixture and API paging
Preview mode had only three dishes, and the connected carousel requested twelve
items at a time. Expanded the fictional fixture to the twenty seeded items and
added category sections listing every returned item on Accueil and La carte.
The frontend now reads all public API pages instead of hiding later drinks.

## Category test used the wrong exact-label locator
The new catalog test timed out locating the category dropdown by exact label text.
Used its accessible combobox role/name instead; desktop and mobile interactions
then successfully filtered drinks and added tea to the basket.

## Existing local PostgreSQL was unavailable during a read-only check
The optional database count check stalled and was stopped. No database data was
changed. Catalog behavior was verified against the fictional seed snapshot and a
paginated API fixture; this does not claim a fresh live PostgreSQL verification.

## The local ffmpeg build has no WebP encoder
The first asset optimization failed because libwebp is unavailable. Encoded the
generated pictures as optimized 768px JPEGs instead, with no new dependency.

## Photo metadata sync could not reach PostgreSQL
The additive photo seed timed out with P2028 before committing. Missing photo
URLs resolve through a frontend slug mapping, preserving custom staff URLs. The
seed has the same mapping for its next successful run; no database sync is claimed.

## Picture test compared an absolute URL with a relative path
The image sanitizer correctly returns an absolute same-origin URL, so an exact
relative-path assertion failed. Match the expected asset pathname instead.

## Rotated wheel bounds caused mobile overflow at some angles
The twenty-item wheel's rotated rectangle extended beyond the viewport even
though the circular layout fitted. A dedicated clipping track now contains the
wheel independently of the backdrop. Added a selection-angle overflow check.

## Pre-push verification ran out of host disk space
After Docker recovery, the combined browser/system run and API integration
runner could not write temporary files (ENOSPC). Stopped the failed run and
removed only task-created temporary preview media, preserving project assets,
database backups and user files. Retrying the required connected checks in a
smaller run with tracing disabled.
The four connected system checks then passed, including meal-and-drink checkout
and staff completion. Backend integration checks also passed on retry.

## First HTTPS push had no Git credential available
The initial push could not obtain an HTTPS username. The existing GitHub CLI
login and SSH key were valid outside the sandbox. Used the CLI credential helper
for the initial main push, then set both repository remotes to verified SSH
authentication. No access token was written into the repository.

## Chatbot treated a budget as an unknown allergen
The new multi-allergen parser initially interpreted “budget 60 MAD” after a comma
as another allergen. Restricted that check to ingredient declarations and added a
real-database regression covering two allergies plus a budget. The corrected
12-test API integration suite passed.

## Demo chatbot could not find its opening-hours FAQ
The demo FAQ title did not identify its hours, and the answer used “12h–22h”
without an hours keyword. Gave the FAQ an explicit hours/address title so it uses
the same intent matcher as the connected chatbot.

## A browser run overlapped source edits
A development-server reload reset the meal carousel during its pause test.
Completed the edits and reran browser verification against stable source files.
A separate API test invocation without network permission failed with EPERM;
rerunning with local-server/database access passed.

## Darija cravings fell through to the unknown-answer fallback
The assistant recognized mostly French/English keywords and only called the model
for FAQ replies. Added Arabizi/Arabic-script Darija food and hours aliases, default
Darija replies, remembered sweet-and-savory preferences, and broader contextual
model responses when configured. Regression checks include the exact reported
“brit nakol chi haja malha w hlwa en meme temps” message.

## Cinnamon allergy clarification loop
The fixed allergen vocabulary missed “canelle” and never resolved the pending
question. Added cinnamon spellings/9erfa, accepted “en vers/envers” declarations,
and retained rare allergens by their supplied names. Spice blends need human
confirmation for cinnamon restrictions. Both reported turns now pass browser
and real-PostgreSQL service tests.

## Expanded chatbot tests reached the shared HTTP rate limit
Adding three rapid turns brought the integration suite over the existing 12-message
per-minute IP quota. Kept production limits intact and exercised the extra
conversation at the service layer against real PostgreSQL transactions; existing
HTTP/controller checks still run. All 13 integration tests then passed.

## Credential-looking text in the local prompts file
A user-added line in prompts.md resembled an API credential. Excluded that file
from commits and pushes; no credential value was copied into project code or
published. Keep provider keys only in the ignored backend environment file.

## Staff regression expected the previous menu heading
The new menu workspace replaced “Le goût, à jour.” with “Une carte qui donne
envie.”. The connected edit succeeded but the test waited for the retired heading.
Updated the assertion and expanded the regression to cover bundled photos and
preparation minutes as well as tags and ingredient quantities.

## Bundled dish photos blocked the HTTPS photo editor
Seeded image paths use /assets while editable remote photos require HTTPS. A
bundled path prefilled into a URL input failed browser validation. Show the
current image separately and leave the replacement URL empty for bundled photos;
omitting a replacement preserves the stored image during updates.

## Vercel Git integration could not attach the repository
Vercel created the CHHIWA project, but its Git integration could not access
ussra-ch/CHHIWA. GitHub pushes still work through the existing SSH connection.
Use an authenticated source deployment through Vercel CLI; automatic deployments
from future Git pushes require granting the Vercel GitHub integration access.

## Cached Vercel CLI uses a different executable path
The cached CLI package exposes dist/vc.js, rather than dist/index.js. Read its
package metadata and used the declared executable; no new global install needed.
