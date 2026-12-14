@event-board
Feature: Event message board
  Scenario: A participant receives an announcement and a staff answer while the site is open
    Given I turn on browser alerts for the event board
    When I ask the event team a question
    And event staff answer it, publish a Q&A and post an announcement
    Then the board and my browser should show the updates without reloading
    And I can mute and stop the alerts for this event
