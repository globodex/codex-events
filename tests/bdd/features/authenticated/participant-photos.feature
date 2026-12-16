@task-451
Feature: Participant photos
  Participants who finished their check-in add their own photos to the event gallery. The event team can hide a photo.

  Scenario: Participant adds a photo after check-in, and event staff hide it
    Given I open my event page of "participant-photos-fixture-event" as "regular_user"
    When I open the activity "Gallery" from my next step
    And I add the photo "build-day-table.png" to the gallery
    Then I should see my photo in the list "From participants"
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

  @task-528-4
  Scenario: A long photo list loads its next photos near its end
    Given I open the gallery of "gallery-pages-fixture-event" as event staff
    Then the gallery should list 60 of its 130 photos
    When I go to the end of the photo list
    Then the gallery should list 120 photos, one step more

  @task-528-4
  Scenario: The photo viewer leads on into photos that the page has not loaded yet
    Given I open the gallery of "gallery-pages-fixture-event" as event staff
    Then the gallery should list 60 of its 130 photos
    When I open the photo "page-photo-060.jpg" in the photo viewer
    And I go to the next photo in the photo viewer
    Then the photo viewer should show the photo "page-photo-061.jpg" as photo 61 of 120

  @task-528-6
  Scenario: The photos of a list stand as a mosaic
    Given I open the gallery of "gallery-pages-fixture-event" as event staff
    Then the photo "page-photo-004.jpg" should start before the taller photo "page-photo-001.jpg" next to it ends
    And the photo "page-photo-004.jpg" should keep its place when more photos of the list are loaded

  @task-528-6
  Scenario: A phone shows two photos next to each other, and one photo with controls
    Given event staff add the photo "phone-one.png" to the gallery of "participant-photos-fixture-event"
    And event staff add the photo "phone-two.png" to the gallery of "participant-photos-fixture-event"
    Then a participant should see 2 photo columns in the gallery of "participant-photos-fixture-event" on a phone
    And event staff should see 1 photo column in the gallery of "participant-photos-fixture-event" on a phone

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

  @task-536
  Scenario: Find my photos privately across the whole event gallery
    Given event staff add the photo "other-event.png" to the gallery of "participant-photos-fixture-event"
    And I open a long gallery with a group photo as a participant
    When the camera is unavailable and I choose a selfie on this device
    Then I see my possible matches from both photo lists without sending my selfie or results
    And only my account in this event remembers my face
    And I can stop a search and forget my face

  @task-542
  Scenario: Staff find their own photos without searching hidden photos
    Given I open a long gallery with a group photo as event staff
    When the camera is unavailable and I choose a selfie on this device
    Then I see my possible matches from both photo lists without sending my selfie or results
    And I can manage photos again when I leave my private matches

  @task-543
  Scenario: Set up a new selfie when the saved face is incompatible
    Given my browser has an incompatible face pattern for this event
    And I open a long gallery with a group photo as a participant
    Then the gallery asks me for a new selfie
    When the camera is unavailable and I choose a selfie on this device
    Then I see my possible matches from both photo lists without sending my selfie or results
    And I can search with my new face after reloading the gallery

  @task-536
  Scenario: Check my selfie before saving it
    Given I open a long gallery with a group photo as a participant
    When I choose pictures with no face or several faces
    Then I can take a selfie instead and the camera stops
    And I see an empty result when no photos match
    And a failed search tells me when no previews could be checked
