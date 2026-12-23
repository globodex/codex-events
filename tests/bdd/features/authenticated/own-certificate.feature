Feature: Own certificate
  After an event, its staff and its checked-in participants find their certificate first on the Overview tab.

  Scenario Outline: The certificate is the first thing on the Overview tab
    Given I open the completed event "own-certificate-fixture-event" as "<persona>"
    Then the Overview tab should start with "<title>"
    And I can open my certificate from there

    Examples:
      | persona      | title                          |
      | judge        | Your Event Staff Certificate   |
      | regular_user | Your participation certificate |
