## ADDED Requirements
### Requirement: Timed escape
The game SHALL present an erupting volcano and a continuously navigable first-person descent with obstacles, pause, failure, win and restart.
#### Scenario: Surviving the eruption
- **WHEN** a player steers, jumps and crosses the finish before timeout
- **THEN** the game shows the result and offers replay
#### Scenario: Caught by the eruption
- **WHEN** time expires
- **THEN** the game ends and offers a fresh attempt
### Requirement: Offline release
The build SHALL include its art, sound and logic in a downloadable HTML game.
#### Scenario: Direct launch
- **WHEN** the HTML file opens in desktop Chrome without a server
- **THEN** the scene renders and input starts a run with sound available
