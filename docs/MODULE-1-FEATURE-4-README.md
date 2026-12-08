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

When a new gig is created, the backend automatically checks the saved searches against the gig details. If a matching active saved search has email notifications enabled, the system sends an email to the corresponding student through the Resend Email API.

## 2. Feature Objectives

- Allow students to create customized saved searches.
- Allow students to view their saved searches.
- Allow students to update existing saved searches.
- Allow students to delete saved searches.
- Allow students to enable or disable email notifications.
- Automatically identify gigs that match saved search criteria.
- Send email notifications when matching gigs are posted.
- Prevent duplicate notification emails when multiple saved searches belonging to the same student match one gig.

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
| Resend | Email notification service |
| Postman | API testing |

## 4. Files Implemented

The following files contain the implementation and integration work for this feature.

| File | Responsibility |
|---|---|
| client/src/SavedSearches.jsx | Saved Searches frontend interface |
| client/src/services/api.js | Automatically attaches JWT authentication tokens to API requests |
| server/models/SavedSearch.js | Saved Search database schema |
| server/controllers/savedSearchController.js | Saved Search CRUD operations |
| server/routes/savedSearchRoutes.js | Protected Saved Search API routes |
| server/services/savedSearchNotificationService.js | Gig matching and email notification logic |
| server/services/emailService.js | Resend email integration |
| server/controllers/gigController.js | Triggers the notification service after a new gig is created |

The gig controller is included only because it connects the existing gig creation process to the notification service. General gig posting and gig searching are outside the scope of this feature.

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

The schema uses Mongoose timestamps and indexes the user ID for efficient retrieval.

## 6. Saved Searches Frontend

File: client/src/SavedSearches.jsx

The frontend provides students with an interface to manage their saved searches.

### Create Saved Search

- Students enter a search name.
- They specify keywords and preferred gig criteria.
- Skills, job types, work modes and experience levels are entered as comma-separated values.
- The frontend converts these values into arrays before sending them to the backend.
- Students can enable or disable email notifications.
- The saved search is submitted through the API.

### View Saved Searches

- Retrieves saved searches belonging to the authenticated student.
- Displays the saved search information.
- Automatically loads saved searches when the component is opened.
- Refreshes the list after successful operations.

### Edit Saved Search

- Loads the selected saved search into the form.
- Allows students to modify the search name and criteria.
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

## 8. Automatic Gig Matching

File: server/services/savedSearchNotificationService.js

The notification service compares newly created gigs with students' saved search criteria.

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
- The newly created gig matches all specified search criteria.

If a search criterion is empty, that criterion does not restrict the matching process.

### Avoiding Duplicate Emails

Matching saved searches are grouped by student ID.

If one student has multiple saved searches matching the same gig, the system sends one email containing the names of all matching saved searches instead of sending separate emails for each search.

## 9. Email Notification Integration

File: server/services/emailService.js

The email service integrates the Resend SDK to send notification emails.

The sendEmail function accepts three parameters:

| Parameter | Description |
|---|---|
| to | Recipient email address |
| subject | Email subject |
| html | HTML email content |

The service performs the following operations:

- Sends emails through Resend.
- Checks for errors returned by the email provider.
- Logs successful email sending operations.
- Handles and reports email sending errors.

### Email Notification Process

1. A new gig is created through the existing gig creation API.
2. The notification service retrieves active saved searches with email alerts enabled.
3. The service compares the new gig with the saved search criteria.
4. Matching saved searches are grouped by student.
5. The corresponding student account is retrieved from MongoDB.
6. One notification email is prepared for each eligible student.
7. The email is sent through Resend.
8. Successful and failed email attempts are counted and logged.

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

1. A student creates a saved search.
2. The search criteria are stored in MongoDB.
3. A new gig is created through the existing backend API.
4. The gig creation controller triggers the saved search notification service.
5. The notification service retrieves active saved searches with email notifications enabled.
6. The service compares the gig against the saved search criteria.
7. Matching searches are grouped by student.
8. The corresponding student receives an email through Resend.
9. The backend logs the number of successful and failed email attempts.

If no saved search matches, no notification email is sent.

## 11. Environment Configuration

The following environment variables are required in the server .env file:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=your_resend_sender_address
JWT_SECRET=your_jwt_secret
```

Actual API keys, database credentials and JWT secrets must never be committed to GitHub.

## 12. Running the Project

### Backend

Open a terminal and run:

```bash
cd server
npm install
npm run dev
```

The backend runs at:

http://localhost:5000

### Frontend

Open another terminal and run:

```bash
cd client
npm install
npm run dev
```

The frontend typically runs at:

http://localhost:5173

## 13. API Testing with Postman

The following API endpoints were used to test this feature and its integration.

| Test | Method | Endpoint |
|---|---|---|
| Create saved search | POST | /api/saved-searches |
| Retrieve saved searches | GET | /api/saved-searches |
| Update saved search | PUT | /api/saved-searches/:id |
| Delete saved search | DELETE | /api/saved-searches/:id |
| Trigger gig matching | POST | /api/gigs |

The Saved Search endpoints require JWT authentication through the Bearer Token authorization option.

The gig creation endpoint is used only to trigger and test the automatic notification workflow. The general gig posting feature is not part of this contribution.

## 14. Testing and Verification

The feature was tested through the Saved Searches website interface and Postman API requests.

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
| Email notification through Resend | Passed |
| Gmail notification delivery | Passed |

### Successful Email Notification Test

During testing, the backend terminal displayed:

```text
Gig notification process completed.
Emails sent: 1
Emails failed: 0
```

The notification email was also successfully received in the student's Gmail inbox.

## 15. Limitations

- Email testing was performed using the configured Resend testing sender.
- Resend testing mode restricts recipients to verified email addresses.
- Sending emails to arbitrary student email addresses in production may require a verified sending domain.
- Gig creation was triggered through the existing backend API because the employer gig posting interface is outside this feature's frontend scope.

## 16. Conclusion

The Saved Searches and Email Notifications feature allows students to save customized gig search preferences and receive email notifications about newly posted matching opportunities.

The implementation includes saved search CRUD operations, individual email notification preferences, automatic gig matching, duplicate notification prevention and email integration through Resend.

The feature was tested through the Saved Searches frontend, Postman API requests and Gmail email verification.

Contributor: Mahadiul Hasan
Student ID: 23101024
Project: GigCampus
Module: Module 1
Feature: Feature 4 - Saved Searches and Email Notifications
