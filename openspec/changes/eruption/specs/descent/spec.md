## ADDED Requirements
### Requirement: Readable tricks
The game SHALL visibly animate each spin and flip by default, with a choice of first-person views.
#### Scenario: Jump
- **WHEN** a player initiates a spin or flip
- **THEN** the complete rider rotates about the corresponding axis and normal view returns after the trick
### Requirement: Eruption
The descent SHALL include a lava pursuit and collapsing lanes.
#### Scenario: Evade a rupture
- **WHEN** the track fractures ahead
- **THEN** a warning indicates a safe line and the intact lane is traversable
#### Scenario: Pursuit
- **WHEN** the lava front reaches the rider
- **THEN** the run ends with the reason displayed
### Requirement: Replay
The game SHALL show optional, measurable challenges for repeated descents.
#### Scenario: Complete run
- **WHEN** a player finishes a challenge on a successful run
- **THEN** the result appears and persists if local storage is available
### Requirement: Two-handed controls
The default input scheme SHALL distribute steering and tricks between hands.
#### Scenario: Arrow key trick
- **WHEN** a player taps an arrow from the ground in the default layout
- **THEN** the rider launches and performs the selected move while A and D retain control of the line
#### Scenario: Classic preference
- **WHEN** the player enables classic controls
- **THEN** the arrows steer, boost and brake without accidentally triggering tricks
