@task-544
Feature: Save event images
  Scenario: Save an original photo from the gallery on an iPhone
    Then I can share the original photo and press and hold it if I dismiss the share menu

  Scenario: Save a certificate on an iPhone
    Then I can share my certificate image after a slow download and still download the PDF

  Scenario: Download a certificate on other devices
    Then the certificate image downloads directly even when my Android phone supports sharing
