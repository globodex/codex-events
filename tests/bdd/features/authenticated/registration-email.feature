Feature: Email confirmation during account registration

  Scenario Outline: Returning from email confirmation resumes the intended event registration
    Given I began registering for "registration-questions-fixture-event" with the unconfirmed email "<email>"
    When I return after confirming my email using "<return signal>"
    Then I can accept the platform terms and continue registering for "registration-questions-fixture-event"

    Examples:
      | email                                      | return signal |
      | registration-focus@bdd.codex-events.test   | window focus  |
      | registration-visible@bdd.codex-events.test | visibility    |

  Scenario Outline: An existing account can resume the event before consent
    Given I open an event with a second sign-in method
    When I choose "<button>" before consent
    Then the "<intent>" request includes my original event registration page

    Examples:
      | button                      | intent  |
      | Continue with your password | sign-in |
      | Link sign-in methods        | link    |
