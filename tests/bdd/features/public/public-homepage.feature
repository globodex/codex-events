Feature: Public homepage
  Visitors can understand the platform entry point before authenticating.

  Scenario: Viewing the signed-out homepage
    Given I am on the public homepage
    Then I should see the hero title "Events"
    And I should see a call to action labeled "Sign in"

  Scenario Outline: Signing in for event credits
    Given I open sign-in for an event credit invitation
    When I start sign-in with "<option>"
    Then the sign-in form requests "<method>" and keeps the credit destination

    Examples:
      | option               | method   |
      | Enter                | email    |
      | Use a password       | password |
      | Continue with Google | google   |
      | Continue with GitHub | github   |
