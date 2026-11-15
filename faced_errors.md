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
