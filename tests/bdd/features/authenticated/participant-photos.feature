@task-451
Feature: Participant photos
  Participants who finished their check-in add their own photos to the event gallery. The event team can hide a photo.

  Scenario: Participant adds a photo after check-in, and event staff hide it
    Given I open my event page of "participant-photos-fixture-event" as "regular_user"
    When I open the activity "Gallery" from my next step
    And I add the photo "build-day-table.png" to the gallery
    Then I should see my photo under "Photos from participants"
    When event staff hide the photo "build-day-table.png" in the gallery of "participant-photos-fixture-event"
    Then the gallery of "participant-photos-fixture-event" should show no participant photos to "regular_user"

  Scenario: An unavailable gallery does not appear empty
    Given I open my event page of "participant-photos-fixture-event" as "regular_user"
    When I open the gallery while its photos are loading
    Then a failed gallery request should show an error without an empty photo count

  @task-527
  Scenario: A photo that did not load is requested again
    Given event staff add the photo "team-table.png" to the gallery of "participant-photos-fixture-event"
    When the preview of the photo "team-table.png" fails once
    Then the gallery should show the photo "team-table.png"
    When the preview of the photo "team-table.png" fails until the gallery stops asking for it
    Then I should be able to try the photo "team-table.png" again

  @task-528-5
  Scenario: The photo viewer leads from one photo to the next on a phone
    Given event staff add the photo "viewer-one.png" to the gallery of "participant-photos-fixture-event"
    And event staff add the photo "viewer-two.png" to the gallery of "participant-photos-fixture-event"
    Then the photo viewer of "participant-photos-fixture-event" should lead from one photo to the next on a phone

  @task-528-2
  Scenario: Only the browser of the person may keep a picture of the gallery
    Given event staff add the photo "kept-picture.png" to the gallery of "participant-photos-fixture-event"
    Then the browser may keep the picture of the photo "kept-picture.png" for one day, and Cloudflare may not

  @task-528-3
  Scenario: A photo that is already in the gallery is not added again
    Given event staff add the photo "added-twice.png" to the gallery of "participant-photos-fixture-event"
    When event staff add the photo "added-twice.png" to the gallery of "participant-photos-fixture-event"
    Then the gallery should hold the photo "added-twice.png" once and say that it was already there

  Scenario: Organizer lets participants add photos in the event builder
    Given I open the event "participant-photos-builder-fixture-event" in the builder as its event admin
    When I let participants add photos to the gallery
    And I save the event in the builder
    Then the builder should still let participants add photos after a reload
