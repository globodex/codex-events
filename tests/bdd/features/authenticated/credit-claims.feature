@task-449
Feature: Credits after check-in
  A confirmed participant claims event credits on the Overview tab after they finished their check-in. Claiming is optional, and the other activities stay open when no credits are left.

  Scenario: Redeeming a code shows it on the Overview tab
    Given I open my event page of "credit-claim-fixture-event" as "regular_user"
    When I redeem the credit "Codex event credit"
    Then I should see the code "BDD-CREDIT-CLAIM-1" for "Codex event credit" without a new tab

  Scenario: Redeeming a link opens the partner site and keeps the link on the Overview tab
    Given I open my event page of "credit-claim-fixture-event" as "regular_user"
    When I redeem the credit "Partner credit"
    Then the redemption page for "Partner credit" should open in a new tab
    And I can reopen the redemption page for "Partner credit" after a reload

  Scenario: Participant who has not checked in sees no credits
    Given I open my event page of "credit-claim-fixture-event" as "judge"
    Then I should see no credits on my event page
    # The event has no agenda, so the next step has no way to show before check-in.
    And I should see no next step

  Scenario: Participant sees that no credits are left and keeps the other activities
    Given I open my event page of "credit-sold-out-fixture-event" as "regular_user"
    Then the credit "Codex event credit" should have no credits left
    And the credit "Codex event credit" should have no redeem button
    And my next step should list the activity "Agenda"
