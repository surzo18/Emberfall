## ADDED Requirements
### Requirement: Continuous verification
CI SHALL run the simulation tests and build the offline file using the lockfile.
#### Scenario: Regression
- **WHEN** a pull request breaks a simulation test
- **THEN** the verification job fails
