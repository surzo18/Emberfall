## ADDED Requirements
### Requirement: Rider and camera
The view SHALL remain first person and show a modeled deck, boots and leg armor in response to view and movement.
#### Scenario: Carving a descent
- **WHEN** a player turns, brakes or jumps
- **THEN** speed, lean, view, board and feedback reflect inertia, lift and impact
### Requirement: Air tricks
The player SHALL be able to spin and flip, combine rotations on a ramp, and time a touch-down input.
#### Scenario: Clean landing
- **WHEN** the player completes a rotation and lands
- **THEN** score is banked and a correctly timed landing grants a bonus
#### Scenario: Over-rotation
- **WHEN** the player runs out of airtime mid-trick
- **THEN** the run continues with a speed penalty and no points for that jump
#### Scenario: Classic descent
- **WHEN** a player finishes without trick inputs
- **THEN** the player can still win on time
