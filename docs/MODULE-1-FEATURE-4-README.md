# GigCampus - Module 1, Feature 4
## Saved Searches and Email Notifications

**Contributor:** Mahadiul Hasan
**Student ID:** 23101024
**Project:** GigCampus
**Module:** Module 1
**Feature:** Feature 4 - Saved Searches and Email Notifications

## 1. Feature Overview

The Saved Searches and Email Notifications feature allows students to save their preferred gig search criteria and receive email notifications when newly posted gigs match their preferences.

Students can create, view, update and delete saved searches. They can also enable or disable email notifications for individual saved searches.

Students can enter multiple skills, job types, work modes and experience levels using removable tags, making the Saved Searches interface easier to use and consistent with the existing employer gig posting interface.

When a new gig is published, the backend automatically checks the saved searches against the gig details. If a matching active saved search has email notifications enabled, the system sends an email to the corresponding student's registered email address through the configured external Email API (Brevo or Resend).

The system supports multiple email providers, allowing the configured provider to be changed without modifying the existing saved search matching logic.

## 2. Feature Objectives

- Allow students to create customized saved searches.
- Allow students to view their saved searches.
- Allow students to update existing saved searches.
- Allow students to delete saved searches.
- Allow students to enable or disable email notifications.
- Allow students to enter multiple search criteria using removable tags.
- Prevent duplicate tags when entering search criteria.
- Provide suggestions for job types, work modes and experience levels.
- Automatically identify gigs that match saved search criteria.
- Send email notifications when matching gigs are posted.
- Send notifications to each matching student's registered email address.
- Prevent duplicate notification emails when multiple saved searches belonging to the same student match one gig.
- Support multiple external email providers.
- Retain backward compatibility with the existing Resend integration.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| React | Saved Searches user interface |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Store saved searches |
| Mongoose | Database schema and operations |
| JWT | Authentication |
| Axios | Frontend API communication |
| Resend | Alternative email notification provider |
| Brevo | Transactional email notification provider |
| Node.js Fetch API | Communication with the Brevo REST API |
| HTML Datalist | Search criteria suggestions |
| Postman | API testing |
| Node.js Test Runner | Automated backend testing |
| Vite | Frontend development and production build |

## 4. Files Implemented

The following files contain the implementation and integration work for this feature.

| File | Responsibility |
|---|---|
| client/src/SavedSearches.jsx | Saved Searches frontend interface and removable tag inputs |
| client/src/services/api.js | Automatically attaches JWT authentication tokens to API requests |
| server/models/SavedSearch.js | Saved Search database schema |
| server/controllers/savedSearchController.js | Saved Search CRUD operations |
| server/routes/savedSearchRoutes.js | Protected Saved Search API routes |
| server/services/savedSearchNotificationService.js | Gig matching and email notification logic |
| server/services/emailService.js | Resend and Brevo email integration and provider selection |
| server/controllers/gigController.js | Original gig creation and notification integration |
| server/.env.example | Email provider configuration template |
| server/testEmail.js | Manual email delivery testing |

### Integration with Existing Features

| File | Responsibility |
|---|---|
| client/src/features/gigs/lib/jobOptions.js | Existing job type, work mode and experience level options reused by the Saved Searches frontend |
| server/services/postPublication.js | Connects the existing employer gig publication workflow to the notification service |
| server/controllers/gigPostingController.js | Triggers post-publication processing when an employer first publishes a gig |
| server/tests/featureIntegration.test.js | Tests the integration between employer gig posting and saved search notifications |

The gig controllers and post-publication service are referenced because they connect the existing gig publication process to the notification service.

The existing job options file is imported to provide matching search criteria suggestions without modifying the employer gig posting implementation.

General gig posting and gig searching are outside the scope of this feature.

### Updated Files

The following files were updated to introduce Brevo and improve the Saved Searches interface:

| File | Update |
|---|---|
| client/src/SavedSearches.jsx | Added reusable removable tag inputs for multiple search criteria |
| server/services/emailService.js | Added Brevo REST API integration and configurable email provider selection |
| server/services/savedSearchNotificationService.js | Updated the email service comment to reflect multiple supported providers |
| server/.env.example | Added email provider selection and Brevo configuration variables |
| docs/MODULE-1-FEATURE-4-README.md | Updated feature documentation and testing results |

No additional npm packages were required for the Brevo integration or the removable tag interface.

## 5. Database Implementation

### SavedSearch Model

File: server/models/SavedSearch.js

The SavedSearch model stores the search preferences of individual students.

The model contains the following fields:

| Field | Description |
|---|---|
| userId | References the associated student account |
| name | Name of the saved search |
| criteria | Stores the student's search preferences |
| emailAlertsEnabled | Controls email notifications |
| isActive | Indicates whether the saved search is active |
| createdAt | Record creation timestamp |
| updatedAt | Last modification timestamp |

### Search Criteria

Each saved search supports the following criteria:

- Keywords
- Skills
- Job types
- Work modes
- Experience levels
- Minimum stipend
- Location

The schema uses Mongoose timestamps and indexes the user ID and creation timestamp for efficient retrieval.

The existing student account contains the registered email address used by the notification service.

No additional database models or database schema changes were required for the Brevo integration or the removable tag interface.

## 6. Saved Searches Frontend

File: client/src/SavedSearches.jsx

The frontend provides students with an interface to manage their saved searches.

### Create Saved Search

- Students enter a search name.
- They specify keywords and preferred gig criteria.
- Skills, job types, work modes and experience levels are displayed as removable tags.
- Students can add multiple values using the tag input fields.
- Students can remove individual tags using the X button.
- The frontend converts the selected values into arrays before sending them to the backend.
- Students can enable or disable email notifications.
- The saved search is submitted through the API.

### Removable Tag Inputs

A reusable SearchTagInput component was implemented within the existing SavedSearches.jsx file.

The component provides removable tag inputs for the following fields:

- Skills
- Job Types
- Work Modes
- Experience Levels

Students can add tags by:

- Typing a value and pressing Enter.
- Entering comma-separated values.
- Leaving the input field after entering a value.

Each added value is displayed as an individual blue tag with an X button.

Clicking the X button removes the corresponding value without submitting the saved search form.

The component prevents adding duplicate tag values without considering uppercase or lowercase differences.

For example, if React has already been added, entering react again will not create another tag.

### Search Criteria Suggestions

The existing job options are imported from:

```text
client/src/features/gigs/lib/jobOptions.js
```

The following existing option arrays are reused:

- JOB_TYPES
- WORK_MODES
- EXPERIENCE_LEVELS

HTML datalist elements provide suggestions for job types, work modes and experience levels.

These suggestions correspond to the options available in the existing employer gig posting interface.

Students can still enter their own values. Using the suggested values reduces typing mistakes and helps ensure compatibility with the existing gig matching logic.

### Tag Input Functions

| Function | Description |
|---|---|
| SearchTagInput | Reusable component for displaying and managing removable tags |
| addTags | Adds new values and prevents duplicate tags |
| removeTag | Removes a selected tag |
| handleTagChange | Updates the corresponding saved search form field |
| toArray | Converts the existing comma-separated form values into arrays before submission |

The original internal form structure is retained.

The selected tags are stored internally using the existing comma-separated format and converted into arrays before sending them to the backend.

This ensures compatibility with existing saved searches, API endpoints and MongoDB records.

Search Name, Keywords, Minimum Stipend and Location remain standard input fields because they represent single-value search criteria.

### View Saved Searches

- Retrieves saved searches belonging to the authenticated student.
- Displays the saved search information.
- Automatically loads saved searches when the component is opened.
- Refreshes the list after successful operations.

### Edit Saved Search

- Loads the selected saved search into the form.
- Displays previously saved skills, job types, work modes and experience levels as removable tags.
- Allows students to modify the search name and criteria.
- Allows students to add or remove individual tags.
- Updates the existing saved search through the backend.

### Delete Saved Search

- Requests confirmation before deletion.
- Sends an authenticated DELETE request.
- Removes the selected saved search.
- Refreshes the saved search list after deletion.

### Notification Preferences

- Allows students to enable or disable email notifications.
- Saves the selected preference in MongoDB.
- Displays the current notification preference.

The frontend uses the existing Axios API configuration, which automatically attaches the JWT token stored in local storage to authenticated requests.

Students are not required to enter a separate email address when creating a saved search. Notifications are automatically sent to the email address associated with their registered GigCampus account.

The removable tag interface was implemented without modifying the existing Saved Search API routes, database schema or automatic gig matching logic.

## 7. Backend Implementation

### Saved Search Controller

File: server/controllers/savedSearchController.js

The controller implements four CRUD operations.

| Function | Description |
|---|---|
| createSavedSearch | Creates a new saved search |
| getSavedSearches | Retrieves the authenticated student's saved searches |
| updateSavedSearch | Updates an existing saved search |
| deleteSavedSearch | Deletes a saved search |

The controller checks that the student account exists when creating a saved search.

For retrieving, updating and deleting searches, the authenticated user's ID is used to ensure that students can only access and manage their own saved searches.

The update operation supports the following fields:

- name
- criteria
- emailAlertsEnabled
- isActive

### Saved Search Routes

File: server/routes/savedSearchRoutes.js

All Saved Search routes are protected using authentication middleware.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/saved-searches | Create a saved search |
| GET | /api/saved-searches | Retrieve saved searches |
| PUT | /api/saved-searches/:id | Update a saved search |
| DELETE | /api/saved-searches/:id | Delete a saved search |

The existing controller and API routes remain unchanged following the addition of Brevo and the removable tag interface.

## 8. Automatic Gig Matching

File: server/services/savedSearchNotificationService.js

The notification service compares newly published gigs with students' saved search criteria.

### Matching Conditions

1. Keywords

Checks whether the saved keyword appears in the gig title or description. Matching is case-insensitive.

2. Skills

Checks whether at least one saved skill exactly matches one of the gig's required skills. Matching is case-insensitive.

3. Job Type

Checks whether the gig's job type exactly matches one of the student's selected job types. Matching is case-insensitive.

4. Work Mode

Checks whether the gig's work arrangement matches one of the student's selected work modes. Matching is case-insensitive.

5. Experience Level

Checks whether the gig's experience level matches the saved preference. Matching is case-insensitive.

6. Minimum Stipend

Checks whether the gig's offered stipend is equal to or greater than the student's minimum stipend requirement.

7. Location

Checks whether the gig location contains the student's saved location text. Matching is case-insensitive.

### Notification Eligibility

Only saved searches satisfying the following conditions are considered:

- The saved search is active.
- Email notifications are enabled.
- The newly published gig matches all specified search criteria.

If a search criterion is empty, that criterion does not restrict the matching process.

### Avoiding Duplicate Emails

Matching saved searches are grouped by student ID.

If one student has multiple saved searches matching the same gig, the system sends one email containing the names of all matching saved searches instead of sending separate emails for each search.

Different eligible students receive separate personalized notification emails.

### Retrieving Student Email Addresses

After identifying matching saved searches, the service retrieves the corresponding student account from MongoDB.

The registered email address of the student is passed to the email service.

```javascript
await sendEmail({
  to: user.email,
  subject: `New gig matching your saved search: ${gig.title}`,
  html: notificationContent
});
```

The example above illustrates how the recipient is determined from the student account. The actual notification HTML is constructed within the notification service.

The recipient is not hardcoded to the email provider account owner's address.

### Integration with Employer Gig Publication

The notification service is connected to the existing Module 1 Feature 3 employer gig posting workflow.

When a new gig is first published, the post-publication service triggers the saved search notification process.

Saving a gig as a draft does not trigger email notifications.

Editing or reopening an already published gig does not trigger another new-gig notification through the current post-publication workflow.

The existing matching logic remains unchanged following the addition of Brevo and removable tag inputs.

## 9. Email Notification Integration

File: server/services/emailService.js

The email service integrates the Resend SDK and the Brevo REST API to send notification emails.

The email provider can be selected through the EMAIL_PROVIDER environment variable without modifying the existing saved search matching logic.

### Supported Email Providers

| Provider | Implementation |
|---|---|
| Resend | Resend SDK |
| Brevo | REST API using Node.js built-in fetch |

Resend remains available for backward compatibility.

Brevo was added to overcome the recipient restrictions encountered with the previously configured Resend testing sender.

### Email Service Functions

| Function | Description |
|---|---|
| sendWithResend | Sends emails through the Resend SDK |
| sendWithBrevo | Sends emails through the Brevo transactional email API |
| sendEmail | Selects the configured email provider and handles email sending |

The sendEmail function accepts an object containing three properties:

| Parameter | Description |
|---|---|
| to | Recipient's registered email address |
| subject | Email subject |
| html | HTML email content |

### Resend Integration

The Resend integration uses the Resend SDK and the existing RESEND_API_KEY and EMAIL_FROM environment variables.

When EMAIL_PROVIDER is set to resend, the email service sends notification emails through Resend.

The existing Resend integration is retained so that developers can continue using their previously configured email provider.

### Brevo Integration

The Brevo integration uses the Brevo transactional email REST API.

API endpoint:

```text
https://api.brevo.com/v3/smtp/email
```

HTTP Method:

```text
POST
```

The service performs the following operations:

- Retrieves the Brevo API key from the backend environment variables.
- Retrieves the configured verified sender email address.
- Retrieves the sender name.
- Creates the recipient information using the student's registered email address.
- Constructs the email subject and HTML content.
- Sends an HTTP POST request using Node.js built-in fetch.
- Authenticates the API request using the Brevo API key.
- Applies a 15-second request timeout.
- Checks whether the API request was successful.
- Returns the Brevo message ID using the existing email service response format.
- Handles unsuccessful API requests.

The Brevo integration does not require an additional SDK or npm package.

### Email Provider Selection

The EMAIL_PROVIDER environment variable determines which email provider is used.

```env
EMAIL_PROVIDER=brevo
```

The system sends emails through Brevo.

```env
EMAIL_PROVIDER=resend
```

The system sends emails through Resend.

If EMAIL_PROVIDER is not specified, Resend is used by default to maintain backward compatibility.

Unsupported provider values result in an error.

The system does not automatically switch to another provider if an email request fails. The configured provider must be changed explicitly.

### Email Error Handling

The email service performs the following operations:

- Checks whether the required provider configuration is available.
- Checks for errors returned by the selected email provider.
- Logs successful email acceptance by the provider.
- Handles and reports email sending errors.
- Returns the message ID when the request is successful.
- Throws an error when the email request fails.

The notification service handles email sending errors individually so that a failed request for one student does not prevent notification attempts for other matching students.

### Email Notification Process

1. An employer publishes a new gig.
2. The notification service retrieves active saved searches with email alerts enabled.
3. The service compares the new gig with the saved search criteria.
4. Matching saved searches are grouped by student.
5. The corresponding student account is retrieved from MongoDB.
6. One personalized notification email is prepared for each eligible student.
7. The email service selects the configured email provider.
8. The email is sent to the student's registered email address.
9. Successful and failed email attempts are counted and logged.

### Email Content

The notification email includes:

- Student name
- Gig title
- Gig description
- Job type
- Work mode
- Experience level
- Stipend
- Location
- Required skills
- Matching saved search names

HTML values inserted into the notification email are escaped to reduce HTML injection risks.

## 10. System Workflow

The overall workflow of this feature is:

1. A student registers or logs into GigCampus.
2. The student creates a saved search.
3. The student enters search criteria using standard inputs and removable tags.
4. The search criteria and notification preferences are stored in MongoDB.
5. An employer publishes a new gig through the existing employer dashboard.
6. The post-publication service triggers the saved search notification service.
7. The notification service retrieves active saved searches with email notifications enabled.
8. The service compares the gig against the saved search criteria.
9. Matching searches are grouped by student.
10. The corresponding student's registered email address is retrieved from MongoDB.
11. A personalized notification email is created.
12. The email service selects Brevo or Resend based on the configured environment variable.
13. The notification is sent to the student's registered email address.
14. The backend logs the number of successful and failed email attempts.

If no saved search matches, no notification email is sent.

The sender email address is used to send notifications on behalf of GigCampus. It is separate from the recipient email address retrieved from the student account.

## 11. Environment Configuration

The following environment variables are configured in the server/.env file:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret

# MODULE 1 / FEATURE 4 - Email Notifications [23101024]
# Supported email providers: resend | brevo
EMAIL_PROVIDER=brevo

# Resend configuration
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=your_resend_sender_address

# Brevo configuration
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_sender_email
BREVO_SENDER_NAME=GigCampus

# Manual email testing
TEST_EMAIL=your_test_recipient_email
```

### Environment Variable Descriptions

| Variable | Description |
|---|---|
| EMAIL_PROVIDER | Determines which email provider is used |
| RESEND_API_KEY | API key used to authenticate Resend requests |
| EMAIL_FROM | Sender email address used by Resend |
| BREVO_API_KEY | API key used to authenticate Brevo requests |
| BREVO_SENDER_EMAIL | Verified sender email address configured in Brevo |
| BREVO_SENDER_NAME | Sender display name |
| TEST_EMAIL | Recipient email address used only for manual testing |

### Brevo Account Configuration

To configure Brevo:

1. Create a Brevo account.
2. Navigate to Settings.
3. Open the Senders, Domains and IPs settings.
4. Add and verify a sender email address.
5. Open the SMTP and API settings.
6. Navigate to API keys.
7. Generate a standard API key with transactional email permissions.
8. Copy the API key into the backend .env file.
9. Configure the verified sender email address and sender name.
10. Set EMAIL_PROVIDER to brevo.
11. Restart the backend server.

An MCP API key is not required for this implementation.

### Switching Email Providers

To use Brevo:

```env
EMAIL_PROVIDER=brevo
```

To use Resend:

```env
EMAIL_PROVIDER=resend
```

The environment variables required by the selected provider must be configured correctly.

Restart the backend after changing the email provider configuration.

### Test Email Address

The TEST_EMAIL environment variable is used only by the manual email testing script.

Actual saved search notifications do not use TEST_EMAIL.

Instead, notification emails are sent to the registered email address of the corresponding student retrieved from MongoDB.

### Environment Security

The server/.env.example file provides a configuration template for both email providers.

Resend remains the default provider in the example configuration for backward compatibility.

Developers can configure their own email provider credentials in their local .env file.

Actual API keys, database credentials and JWT secrets must never be committed to GitHub.

The actual .env file is excluded from version control through the project's .gitignore file.

Only the .env.example file containing placeholder values should be committed.

## 12. Running the Project

### Backend

Open a terminal and run:

```bash
cd server
npm install
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### Frontend

Open another terminal and run:

```bash
cd client
npm install
npm run dev
```

The frontend typically runs at:

```text
http://localhost:5173
```

For Windows PowerShell, npm.cmd can be used instead of npm if required.

### Manual Email Testing

Before testing the automatic saved search notification workflow, the email provider can be tested independently.

Configure the desired provider and TEST_EMAIL in the server/.env file.

Open a terminal and run:

```bash
cd server
node testEmail.js
```

If Brevo accepts the email request successfully, the terminal displays output similar to:

```text
Email accepted by brevo: <message-id>
Test email completed!
```

Check the configured recipient's inbox and spam folder to verify actual email delivery.

The manual email testing script does not require creating a gig or modifying the MongoDB database.

### Frontend Production Build

Open the client directory and run:

```bash
cd client
npm run build
```

For Windows PowerShell:

```powershell
npm.cmd run build
```

This checks whether the updated frontend can be built successfully for production.

## 13. API Testing with Postman

The following API endpoints were used to test this feature and its integration.

| Test | Method | Endpoint |
|---|---|---|
| Create saved search | POST | /api/saved-searches |
| Retrieve saved searches | GET | /api/saved-searches |
| Update saved search | PUT | /api/saved-searches/:id |
| Delete saved search | DELETE | /api/saved-searches/:id |
| Trigger gig matching by publishing a new gig | POST | /api/gigs |

An existing employer draft can also be published using the integrated gig status endpoint:

```text
PATCH /api/gigs/:id/status
```

The Saved Search endpoints require JWT authentication through the Bearer Token authorization option.

The gig creation and publication endpoints are used only to trigger and test the automatic notification workflow. The general gig posting feature is not part of this contribution.

Changing the email provider or using removable tags does not require any changes to the existing Saved Search API routes.

## 14. Testing and Verification

The feature was tested through the Saved Searches website interface, Postman API requests, employer gig publication, email delivery verification and automated backend testing.

The following tests were performed:

| Test Case | Result |
|---|---|
| Create saved search | Passed |
| Retrieve saved searches | Passed |
| Update saved search | Passed |
| Delete saved search | Passed |
| Enable email notifications | Passed |
| Disable email notifications | Passed |
| Matching gig detection | Passed |
| Non-matching gig detection using automated tests | Passed |
| Email notification through Resend (previous implementation) | Passed |
| Brevo API connection | Passed |
| Email delivery to personal Gmail | Passed |
| Email delivery to BRAC University email | Passed |
| Automatic notification to multiple student accounts | Passed |
| Personalized student names in notification emails | Passed |
| Gig details included in notification emails | Passed |
| Matching saved search names included in notification emails | Passed |
| Removable saved search tag interface | Passed |
| Saving multiple tag values | Passed |
| Editing existing saved search tags | Passed |
| Removing and replacing tag values | Passed |
| Retrieving updated saved search criteria | Passed |
| Existing backend automated tests | Passed |
| Frontend production build | Passed |

### Original Resend Implementation Test

The original implementation was tested using the configured Resend testing sender.

During testing, the backend terminal displayed:

```text
Gig notification process completed.
Emails sent: 1
Emails failed: 0
```

The notification email was successfully received in the configured recipient's Gmail inbox.

However, the configured Resend testing sender restricted email delivery to the permitted recipient.

Brevo was introduced to address this limitation while retaining Resend as an alternative provider.

### Brevo Manual Email Test

The Brevo API was first tested independently using the existing testEmail.js script.

A standard test email was sent to a BRAC University email address, which was different from the configured Brevo sender email address.

The backend terminal displayed:

```text
Email accepted by brevo: <message-id>
Test email completed!
```

The test email was successfully received in the BRAC University email inbox.

### Multiple Student Notification Test

The complete notification workflow was tested using two different registered student accounts.

| Student Account | Registered Email Type |
|---|---|
| Mahadi Bracu | BRAC University email |
| Mahadi Antor | Personal Gmail |

Both student accounts created active saved searches with the following configuration:

| Field | Value |
|---|---|
| Search Name | Brevo Notification Test |
| Keywords | BREVO-DEMO-23101024 |
| Minimum Stipend | 0 |
| Email Notifications | Enabled |

An employer then published a matching demonstration gig through the existing employer gig posting dashboard.

### Demonstration Gig Details

| Field | Value |
|---|---|
| Job Title | BREVO-DEMO-23101024 |
| Company Name | GigCampus Testing |
| Job Category | Web Development |
| Job Type | Internship |
| Work Mode | Remote |
| Experience Level | Beginner |
| Required Skills | HTML |
| Compensation Type | Fixed |
| Stipend | BDT 5000 |
| Payment Period | Monthly |
| Location | Dhaka |
| Application Deadline | 31 December 2026 |

After publishing the demonstration gig, the automatic saved search notification service identified the two matching student accounts.

The service retrieved their individual registered email addresses and sent separate personalized emails through Brevo.

### Successful Email Notification Result

The backend terminal displayed:

```text
Email accepted by brevo: <message-id>
Email accepted by brevo: <message-id>
Gig notification process completed.
Emails sent: 2
Emails failed: 0
```

Both matching students successfully received notification emails in their respective inboxes.

| Verification | Result |
|---|---|
| Matching student accounts | 2 |
| Successful email requests | 2 |
| Failed email requests | 0 |
| Verified inbox deliveries | 2 |
| Live notification test result | Passed |

Each received email contained the corresponding student's name, gig information and matching saved search name.

This test confirmed that notifications are sent to the email addresses associated with the registered student accounts rather than being restricted to the email provider account owner's address.

### Saved Search Tag Interface Testing

The updated Saved Searches interface was tested by creating a new saved search with multiple criteria displayed as removable tags.

The following test configuration was used:

| Field | Value |
|---|---|
| Search Name | Tag Input Test |
| Skills | HTML, React, JavaScript |
| Job Types | Internship, Part-time |
| Work Modes | Remote, Hybrid |
| Experience Levels | Beginner, Entry Level |
| Minimum Stipend | 0 |
| Email Notifications | Enabled |

All four multi-value criteria fields displayed the selected values as individual tags with X buttons.

The saved search was successfully created and the selected criteria were displayed in the saved search list.

### Editing and Removing Tags

The existing Tag Input Test saved search was opened for editing.

The following changes were made:

- Removed HTML from the selected skills using the X button.
- Added CSS to the selected skills.
- Retained the existing job types, work modes and experience levels.
- Submitted the updated saved search.

The updated saved search displayed the following values:

| Field | Updated Value |
|---|---|
| Skills | React, JavaScript, CSS |
| Job Types | Internship, Part-time |
| Work Modes | Remote, Hybrid |
| Experience Levels | Beginner, Entry Level |

The HTML tag was successfully removed and CSS was successfully added.

The updated criteria were saved and displayed correctly without modifying the database schema or API request structure.

### Automated Backend Testing

The complete existing backend test suite was executed after the Brevo integration.

The following command was used:

```bash
cd server
npm test
```

For Windows PowerShell:

```powershell
npm.cmd test
```

### Automated Test Results

```text
tests 61
suites 0
pass 61
fail 0
cancelled 0
skipped 0
todo 0
```

| Test Summary | Result |
|---|---|
| Total Tests | 61 |
| Passed | 61 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| Pass Rate | 100% |

The existing automated tests include verification of:

- Matching saved searches triggering notifications.
- Minimum stipend filters excluding unpaid gigs.
- Non-matching gigs not triggering notifications.
- Compatibility between the existing employer gig posting and saved search features.
- Other existing backend functionality.

The automated saved search integration tests use a mocked email service rather than sending real emails.

Actual Brevo email delivery was verified separately through the manual email test and the live multiple-student notification test.

The Resend provider was retained for backward compatibility but was not retested through a live API request during the Brevo update.

### Frontend Production Build Testing

The frontend production build was executed after implementing the removable tag interface.

The following command was used from the client directory:

```powershell
npm.cmd run build
```

The build output confirmed:

```text
2285 modules transformed.
built in 460ms
```

| Verification | Result |
|---|---|
| React component compilation | Passed |
| Existing job options import | Passed |
| Frontend production build | Passed |
| Reported build errors | 0 |

The frontend production build completed successfully without reported build errors.

## 15. Limitations

- The original configured Resend testing sender has recipient restrictions.
- Brevo supports notification delivery to different registered student email addresses, subject to provider policies and sending limits.
- Successful acceptance by an email provider does not guarantee delivery to a recipient's inbox.
- Email delivery may be affected by spam filtering, invalid recipient addresses or email provider availability.
- Using a free email address as the sender may result in the provider rewriting the sender address.
- A verified sending domain is recommended for production deployment.
- Email notifications depend on valid backend email provider configuration.
- The email provider is selected manually through environment variables.
- Automatic fallback between email providers is not implemented.
- The notification service logs failed email requests but does not implement automatic retries.
- Job type, work mode and experience level suggestions are provided using the existing job options, but manually entered values must still match the corresponding gig values.
- General employer gig creation and gig searching are outside the scope of this feature.

## 16. Conclusion

The Saved Searches and Email Notifications feature allows students to save customized gig search preferences and receive email notifications about newly posted matching opportunities.

The implementation includes saved search CRUD operations, individual email notification preferences, automatic gig matching, duplicate notification prevention and configurable email integration through Resend and Brevo.

The original Resend integration remains available for backward compatibility, while Brevo provides an alternative transactional email provider for sending notifications to different registered student email addresses.

The Brevo integration uses Node.js built-in fetch to communicate with the external Brevo REST API without requiring additional npm packages.

The updated implementation successfully delivered personalized email notifications to two different registered student accounts following the publication of a matching demonstration gig.

Both notification emails were successfully received, with zero reported email failures.

The Saved Searches frontend was improved with removable tag inputs for skills, job types, work modes and experience levels, while preserving the existing page design and CRUD operations.

Students can add, remove and update individual tags, prevent duplicate values and use suggestions based on the existing employer gig posting options.

All 61 existing automated backend tests passed after the email provider update.

The frontend production build completed successfully after the removable tag interface update.

The database schema, Saved Search API routes and automatic gig matching logic remain unchanged.

Contributor: Mahadiul Hasan
Student ID: 23101024
Project: GigCampus
Module: Module 1
Feature: Feature 4 - Saved Searches and Email Notifications