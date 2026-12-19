## ADDED Requirements
### Requirement: Readable jumps
The game SHALL make jumps understandable with one press and retain first-person trick continuity.
#### Scenario: Jump
- **WHEN** a river is in reach
- **THEN** the input shown to the player is sufficient to clear it without a second landing action
#### Scenario: Trick
- **WHEN** a rider requests a spin or flip with enough airtime
- **THEN** the helmet completes the rotation before landing without switching view or displaying a timing bar
#### Scenario: Late input
- **WHEN** the requested move cannot be completed before touchdown
- **THEN** no partial rotation or failure is forced on the player
