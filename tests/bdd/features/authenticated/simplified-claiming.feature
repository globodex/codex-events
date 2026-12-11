Feature: Simplified Meetup claiming
  Checked-in Luma attendees can use the private event link to receive their available giveaways and record their attendance.

  Scenario: Regular user redeems from the private link and returns to the same coupon
    When I open the simplified claiming link with the saved "regular_user" session
    Then I should see my saved Luma email ready to confirm
    When I replace the Luma email with "missing@example.com"
    And I confirm the simplified claim
    Then I should be able to correct the unmatched Luma email
    When I restore my saved Luma email
    And I confirm the simplified claim
    Then I should be redirected to the simplified claiming coupon
    When I open the simplified claiming link again
    Then I should be redirected to the simplified claiming coupon
    And the "event_admin" should see the simplified claiming participant checked in

  Scenario: Event admin sees the attendee claiming QR settings
    When I open the simplified claiming settings with the saved "event_admin" session
    Then I should see the attendee claiming QR settings

  Scenario: Participant opens a redemption link after claiming has closed
    When I open the closed simplified claiming link with the saved "regular_user" session
    Then I should see that redemption has closed

  Scenario: Organizer adds codes and previews the combined giveaway email in the builder
    When I add a code giveaway in the simplified event builder
    Then I should see automatically detected codes and the combined email preview
    When I open a personal invitation to the simplified event
    And I confirm the simplified claim
    Then I should see my personal link and code together
    When I open the simplified claiming link again
    Then I should see my personal link and code together

  Scenario: Organizer sees the saved Luma connection with credentials collapsed
    When I open the connected Luma event in the builder
    Then I can edit and cancel the saved Luma connection without losing it
