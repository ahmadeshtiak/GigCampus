# GigCampus - Module 3, Feature 3
## AI-Assisted Digital Contract Management

**Contributor:** Mahadiul Hasan
**Student ID:** 23101024
**Project:** GigCampus
**Module:** Module 3
**Feature:** Feature 3 - AI-Assisted Digital Contract Management

## 1. Feature Overview

The AI-Assisted Digital Contract Management feature allows SME employers to generate and customize digital contracts for hired students.

Employers can specify project details, deliverables, payment amounts, payment schedules, project deadlines and terms and conditions.

The system integrates an external AI API through OpenRouter to assist employers with contract drafting, grammar correction and wording enhancement.

Both employers and hired students can review the proposed contract and suggest changes before proceeding.

Employers can modify contract details, save new revisions, resolve change requests and prepare the agreed contract for electronic signing.

## 2. Feature Objectives

- Allow employers to create digital contracts for hired students.
- Allow employers to view and customize existing contracts.
- Allow employers to specify project details and deliverables.
- Allow employers to specify payment amounts and project deadlines.
- Allow employers to create and manage payment schedules.
- Integrate OpenRouter for AI-assisted contract drafting.
- Provide AI-assisted grammar correction.
- Provide AI-assisted wording enhancement.
- Allow employers to review, apply or discard AI-generated suggestions.
- Allow both parties to review the proposed contract.
- Allow both parties to submit change requests.
- Allow employers to resolve change requests.
- Maintain contract revision information.
- Prepare the agreed contract for electronic signing.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| React | Digital Contracts frontend interface |
| JavaScript | Frontend and backend application logic |
| CSS | Digital Contracts interface styling |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Store contracts and change requests |
| Mongoose | Database schema and operations |
| JWT | Authentication and user identification |
| Axios | Frontend API communication |
| OpenRouter API | AI contract drafting and text enhancement |
| Zod | Request and AI response validation |
| Express Rate Limit | AI request rate limiting |
| Node.js Test Runner | Automated backend testing |

## 4. Files Implemented

The following files contain the implementation and integration work for this feature.

| File | Responsibility |
|---|---|
| client/src/features/contracts/Contracts.jsx | Contract creation, editing, AI assistance and review interface |
| client/src/features/contracts/contracts.css | Styling for the Digital Contracts interface |
| client/src/App.jsx | Integrates Digital Contracts into the student dashboard |
| client/src/features/gigs/EmployerApp.jsx | Integrates Digital Contracts into the employer dashboard |
| server/models/Contract.js | Contract database schema |
| server/controllers/contractController.js | Contract creation, retrieval, editing and review operations |
| server/controllers/contractAiController.js | AI assistance request handling |
| server/services/contractAiService.js | OpenRouter integration and AI response validation |
| server/routes/contractRoutes.js | Protected contract API routes |
| server/utils/contractAccess.js | Contract authorization and revision validation |
| server/tests/contractAiService.test.js | Automated AI contract assistance testing |
| server/server.js | Registers the Digital Contracts API routes |
| server/.env.example | Example environment configuration |

The existing application management system is integrated with the contract management feature.

The system uses existing hired applications to identify the employer, student and associated gig.

The Digital Contracts frontend, Contract model and contract routes are also shared with Module 3, Feature 4.

## 5. Database Implementation

### Contract Model

File: server/models/Contract.js

The Contract model stores the agreement between an employer and a hired student.

The following fields are used for contract management:

| Field | Description |
|---|---|
| applicationId | References the associated hired application |
| gigId | References the associated gig |
| employerId | References the employer account |
| studentId | References the hired student account |
| projectTitle | Title of the project |
| projectDetails | Project description and deliverables |
| totalAmountMinor | Total contract payment stored in poisha |
| currency | Contract currency, BDT |
| deadline | Project completion deadline |
| terms | Contract terms and conditions |
| paymentSchedule | List of scheduled contract payments |
| status | Current contract status |
| revision | Current contract revision number |
| suggestions | Contract change requests |
| createdAt | Contract creation timestamp |
| updatedAt | Last modification timestamp |

The applicationId field is unique to prevent duplicate contracts for the same application.

### Payment Schedule

Each contract can contain multiple payment schedule entries.

| Field | Description |
|---|---|
| title | Name of the scheduled payment |
| dueDate | Scheduled payment deadline |
| amountMinor | Scheduled payment amount in poisha |

Payment amounts are stored in minor currency units to avoid floating-point calculation inconsistencies.

For BDT:

- 1 BDT = 100 poisha.
- 2,000 BDT = 200,000 poisha.

The backend validates that:

- Payment amounts are non-negative.
- Scheduled payments equal the total contract amount.
- Scheduled payment deadlines do not exceed the project deadline.
- Paid contracts contain a payment schedule before proceeding through review.

### Contract Change Suggestions

Each change suggestion contains:

| Field | Description |
|---|---|
| authorId | References the user who submitted the suggestion |
| authorRole | Identifies whether the author is a student or employer |
| message | Requested contract change |
| revision | Contract revision associated with the suggestion |
| createdAt | Suggestion creation timestamp |
| resolvedAt | Suggestion resolution timestamp |

## 6. Digital Contracts Frontend

File: client/src/features/contracts/Contracts.jsx

The Digital Contracts interface is available through both employer and student dashboards.

### Employer Digital Contracts Interface

URL:

http://localhost:5173/employer/contracts

Employers can:

- View existing contracts.
- Create contracts for hired students.
- Enter project details and deliverables.
- Specify payment amounts and project deadlines.
- Enter contract terms and conditions.
- Add and remove payment schedule entries.
- Save contract drafts.
- Edit and save contract revisions.
- Generate AI-assisted contract suggestions.
- Apply or discard AI suggestions.
- Send contracts for review.
- Submit and resolve change requests.
- Request final confirmation.

### Student Digital Contracts Interface

URL:

http://localhost:5173/contracts

Students can:

- View contracts shared by their employers.
- Review project details and deliverables.
- Review payment amounts and payment schedules.
- Review project deadlines.
- Review terms and conditions.
- Submit change requests.
- View pending and resolved suggestions.

Students cannot directly modify the employer's contract content.

Unshared contract drafts remain private to employers.

### Refresh Functionality

Both dashboards provide a Refresh button to retrieve the latest contract details, revisions, statuses and change requests.

## 7. Backend Implementation

### Contract Controller

File: server/controllers/contractController.js

The controller implements the following operations:

| Function | Description |
|---|---|
| createContract | Creates a contract for a hired student |
| getContracts | Retrieves contracts belonging to the authenticated user |
| getContractById | Retrieves a specific authorized contract |
| updateContract | Updates contract details and creates a new revision |
| sendForReview | Shares the proposed contract with the student |
| addSuggestion | Records a contract change request |
| resolveSuggestion | Marks a change request as resolved |
| requestConfirmation | Moves the agreed contract to the signing stage |

### Contract Creation

The employer selects an existing hired application and enters the required contract information.

The backend verifies that:

- The application exists.
- The application status is Hired.
- The authenticated employer owns the associated gig.
- A contract does not already exist for the application.
- The submitted contract information is valid.

The contract is then stored in MongoDB with Draft status and an initial revision number of 1.

### Contract Revision

Employers can modify existing contract details before finalization.

Saving a revision:

- Updates the contract information.
- Increases the contract revision number.
- Returns the contract to Draft status.
- Invalidates previous signatures and confirmations.

This ensures that previous confirmations cannot be reused for a modified agreement.

### Contract Routes

File: server/routes/contractRoutes.js

All contract endpoints are protected using authentication middleware.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/contracts | Create a contract |
| GET | /api/contracts | Retrieve authorized contracts |
| GET | /api/contracts/:id | Retrieve contract details |
| PATCH | /api/contracts/:id | Update contract details |
| POST | /api/contracts/:id/ai-assist | Generate AI suggestions |
| POST | /api/contracts/:id/review | Send a contract for review |
| POST | /api/contracts/:id/suggestions | Submit a change request |
| PATCH | /api/contracts/:id/suggestions/:suggestionId/resolve | Resolve a change request |
| POST | /api/contracts/:id/request-confirmation | Request final confirmation |

## 8. AI Contract Assistance

Files:

- server/controllers/contractAiController.js
- server/services/contractAiService.js

The AI Contract Assistant integrates OpenRouter to help employers prepare professional contract descriptions and terms.

### AI Assistance Options

| Option | Purpose |
|---|---|
| Generate draft | Generates suggested project details and contract terms |
| Fix grammar | Corrects grammar, spelling and punctuation |
| Enhance wording | Improves professional wording and clarity |

### Generate Draft

The AI generates suggested project descriptions and proposed terms based on existing project information.

The AI is instructed not to invent prices, deadlines, deliverables or obligations.

### Fix Grammar

The AI corrects grammar, spelling and punctuation while attempting to preserve the original meaning of the agreement.

### Enhance Wording

The AI improves the clarity and professional wording of project descriptions and contract terms.

### AI Assistance Workflow

1. The employer creates a contract draft.
2. The employer selects an AI assistance option.
3. The frontend sends the selected assistance mode and relevant contract text to the backend.
4. The backend validates the request.
5. The AI service sends the contract text to OpenRouter.
6. OpenRouter generates suggested project details and terms.
7. The backend validates the AI response.
8. The frontend displays the generated suggestions.
9. The employer can apply or discard the suggestions.
10. Applied suggestions are transferred to the contract editor.
11. The employer explicitly saves the updated contract revision.

AI suggestions do not automatically modify the saved contract.

### AI Response Validation

The AI response must contain:

- projectDetails
- terms

The response is validated using Zod before being returned to the frontend.

Structured contract fields such as payment amounts, payment schedules and project deadlines are not modified by the AI response.

The maximum combined length of project details and terms submitted for AI assistance is 12,000 characters.

The AI endpoint is limited to 8 requests per minute per authenticated user.

### AI Error Handling

The system handles:

- Missing API configuration.
- Invalid AI responses.
- External API failures.
- Request timeouts.
- API usage limits.
- Excessively long contract text.

If AI assistance is unavailable, employers can continue preparing and modifying contracts manually.

## 9. Contract Review and Change Requests

Employers can send a saved contract to hired students for review.

The contract status changes to Under Review.

The student can then access the proposed agreement and submit suggestions regarding the contract.

### Change Request Process

1. The employer sends the contract for review.
2. The student reviews the proposed agreement.
3. Either participant submits a change suggestion.
4. The system records the suggestion and its author.
5. The contract status changes to Changes Requested.
6. Existing signatures and confirmations are invalidated.
7. The employer reviews the requested change.
8. The employer modifies the agreement if necessary.
9. The employer marks the suggestion as resolved.
10. The employer sends the contract for review again.

Marking a suggestion as resolved does not automatically change the contract text.

The employer must manually update and save the contract content when necessary.

### Contract Status Management

| Status | Description |
|---|---|
| Draft | The employer is preparing or editing the contract |
| Under Review | The contract has been shared for review |
| Changes Requested | A participant has requested contract changes |
| Awaiting Confirmation | The reviewed contract is ready for electronic signing |

The Finalizing and Finalized statuses are handled by Module 3, Feature 4.

### Request Confirmation

After the contract has been reviewed, the employer can request final confirmation.

The system verifies that the contract is under review, the required contract information is valid and no unresolved suggestions remain.

The contract then enters Awaiting Confirmation status.

The electronic signing functionality provided by Module 3, Feature 4 becomes available.

## 10. Authentication and Access Control

File: server/utils/contractAccess.js

The system uses the existing JWT authentication mechanism to identify employers and students.

The following access control measures are implemented:

- Only authenticated users can access contract endpoints.
- Only employers can create and directly edit contracts.
- Contracts can only be created for hired applications.
- The employer must own the associated gig.
- Users can only access contracts belonging to them.
- Students cannot access unshared drafts.
- Contract revisions are validated before modifications.
- Finalizing and finalized contracts cannot be edited.
- Simultaneous updates are protected using Mongoose optimistic concurrency.

## 11. System Workflow

The overall workflow of this feature is:

1. A student applies for a gig.
2. The employer changes the application status to Hired.
3. The employer opens the Digital Contracts page.
4. The employer creates a contract for the hired application.
5. Project details, payment amounts, deadlines and terms are entered.
6. The contract is saved as a draft.
7. The employer optionally uses AI-assisted drafting, grammar correction or wording enhancement.
8. The employer reviews and saves the required changes.
9. The employer sends the agreement for review.
10. The student reviews the proposed agreement.
11. Either participant can suggest changes.
12. The employer resolves pending suggestions and revises the agreement if necessary.
13. The employer requests final confirmation.
14. The agreement proceeds to electronic signing through Module 3, Feature 4.

## 12. Environment Configuration

The following environment variables are used in the server `.env` file:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
OPENROUTER_API_KEY=your_openrouter_api_key
CONTRACT_AI_MODEL=openrouter/free
```

The existing OpenRouter API key from Module 2 can be reused.

The AI contract service uses the following API endpoint:

```text
https://openrouter.ai/api/v1/chat/completions
```

The default configured model routing option is:

```text
openrouter/free
```

OpenRouter may select different available free AI models through this routing option.

The contract AI service operates independently of the existing ATS matching service.

Actual API keys, database credentials and JWT secrets must never be committed to GitHub.

## 13. Running the Project

### Backend

Open a terminal and run:

```bash
cd server
npm.cmd install
npm.cmd run dev
```

The backend runs at:

http://localhost:5000

### Frontend

Open another terminal and run:

```bash
cd client
npm.cmd install
npm.cmd run dev
```

The frontend runs at:

http://localhost:5173

## 14. Testing and Verification

The feature was tested using separate employer and student accounts through the GigCampus website interface.

The following tests were performed:

| Test Case | Result |
|---|---|
| Select a hired student | Passed |
| Enter project details and deliverables | Passed |
| Specify payment amounts and deadlines | Passed |
| Add multiple payment schedule entries | Passed |
| Create and save a contract draft | Passed |
| Retrieve a saved contract | Passed |
| Generate AI contract suggestions | Passed |
| Request AI grammar correction | Passed |
| Request AI wording enhancement | Passed |
| Apply AI suggestions to the editor | Passed |
| Send a contract for review | Passed |
| View the shared contract from the student dashboard | Passed |
| Submit contract change requests | Passed |
| Display change requests on the employer dashboard | Passed |
| Mark change requests as resolved | Passed |
| Request final confirmation | Passed |

### Successful Contract Creation Test

During testing, an employer created a website development contract for a hired student.

The total contract payment was BDT 5,000 with a project deadline of January 15, 2027.

The payment schedule contained:

| Payment Title | Due Date | Amount |
|---|---|---|
| Initial design | January 5, 2027 | BDT 2,000 |
| Final delivery | January 15, 2027 | BDT 3,000 |

The contract was successfully created and stored as a draft.

### AI Assistance Test

The employer tested the Generate draft, Fix grammar and Enhance wording options.

The generated suggestions were displayed in the AI Contract Assistant section.

The wording enhancement result was successfully applied to the contract editor.

### Contract Review Test

The employer sent the contract to the student for review.

The student submitted the following suggestion:

"Please include a README file as part of the final project delivery."

The suggestion was successfully displayed on the employer dashboard.

The employer marked the suggestion as resolved and proceeded to the confirmation stage.

### Automated Backend Testing

File: server/tests/contractAiService.test.js

The automated AI service test verified that valid AI contract suggestions are returned from a mocked OpenRouter response.

Run the backend test suite:

```bash
cd server
npm.cmd test
```

The complete backend test suite passed all 61 tests during testing.

### Frontend Build Verification

```bash
cd client
npm.cmd run build
```

The frontend production build completed successfully.

### Additional Verification

Saving a modified contract revision and verifying the invalidation of earlier confirmations should be tested separately.

The demonstrated finalized contract remained at Revision 1.

## 15. Limitations

- AI assistance depends on the availability of the OpenRouter API.
- AI-generated text may vary depending on the selected AI model.
- AI-generated suggestions require manual review before saving.
- AI assistance does not provide legal advice.
- Only employers can directly modify contract content.
- Contract updates from the other participant may require the Refresh button.
- The contract payment schedule records the agreed payment information but does not execute payments.
- Actual milestone-based payment processing and wallet functionality belong to Module 3, Feature 5.
- Electronic signature upload, agreement confirmation and PDF generation belong to Module 3, Feature 4.

## 16. Conclusion

The AI-Assisted Digital Contract Management feature allows employers to create and customize digital contracts for hired students.

The implementation includes project details, payment schedules, deadlines, contract terms, revision management and change request handling.

OpenRouter integration provides AI-assisted contract drafting, grammar correction and wording enhancement.

Both employers and hired students can review proposed agreements and suggest changes before proceeding to the electronic signing stage.

The feature was tested through the Digital Contracts frontend, automated backend testing and frontend production build verification.

Contributor: Mahadiul Hasan
Student ID: 23101024
Project: GigCampus
Module: Module 3
Feature: Feature 3 - AI-Assisted Digital Contract Management