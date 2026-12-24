Feature: Certificate on LinkedIn
  After someone adds a certificate to their profile, LinkedIn suggests a post with a generic picture.
  The certificate page tells people to skip it and offers a post that shows the certificate.

  Scenario: Add a certificate to a profile and share it as a post
    Given I open the certificate page "/events/e2e-fixture-event/preview"
    When I choose "Add to LinkedIn"
    Then I should be told to skip the post that LinkedIn suggests
    And "Add to profile" should open the LinkedIn form for this certificate
    And "Share as a post" should open a LinkedIn post about this certificate
