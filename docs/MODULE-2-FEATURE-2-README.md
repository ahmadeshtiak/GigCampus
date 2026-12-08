
# GigCampus - Module 2, Feature 2
## ATS-Based CV Matching and Applicant Evaluation System

**Contributor:** Mahadiul Hasan
**Student ID:** 23101024
**Project:** GigCampus
**Module:** Module 2
**Feature:** Feature 2 - ATS Matching Algorithm

## 1. Feature Overview

The ATS-Based CV Matching and Applicant Evaluation feature allows SME employers to evaluate student applications by comparing the student's CV information with the requirements of a job opportunity.

The system uses an AI-powered ATS matching algorithm through the OpenRouter API to analyze student profiles and employer job requirements. It generates a percentage-based match score, identifies matched and missing skills, and provides a short explanation of the evaluation.

If the AI service is unavailable or returns an invalid response, the system uses a local skill-matching fallback to ensure that an ATS result can still be generated.

Employers can view detailed ATS evaluation results, recalculate an applicant's match score, sort applicants from highest to lowest or lowest to highest match percentage, and update application statuses.

The CV Builder is integrated with the authenticated student account so that the ATS retrieves the correct student's CV information during evaluation.

## 2. Feature Objectives

- Integrate student CV information with the ATS matching system.
- Associate CV records with authenticated student accounts.
- Compare student CV information with employer job requirements.
- Generate percentage-based ATS match scores.
- Identify matched and missing skills.
- Generate AI-based explanations for applicant evaluations.
- Provide a local matching fallback when the AI service is unavailable.
- Allow employers to view detailed ATS evaluation results.
- Allow employers to recalculate ATS match scores.
- Allow employers to sort applicants by ATS match percentage.
- Allow employers to update application statuses.
- Allow students to track their application progress.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| React | CV Builder and Applications frontend interfaces |
| JavaScript | Frontend and backend application logic |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Store CV and application information |
| Mongoose | Database schema and operations |
| JWT | Authentication and user identification |
| Axios | Frontend API communication |
| OpenRouter API | AI-based ATS matching |
| Postman | API testing |

## 4. Files Implemented

The following files contain the implementation and integration work for this feature.

| File | Responsibility |
|---|---|
| client/src/App.jsx | Integrates the authenticated student account with the CV Builder and handles CV loading and saving |
| client/src/features/applications/Applications.jsx | Employer Applications interface, ATS evaluation display, applicant sorting and application status management |
| client/src/features/applications/applications.css | Styling for the Applications interface and ATS evaluation components |
| server/services/atsMatchingService.js | AI-based ATS matching, response validation and local fallback matching |
| server/controllers/applicationController.js | Application creation, student CV retrieval, ATS evaluation, recalculation and application status updates |
| server/routes/applicationRoutes.js | Protected application API routes and employer/student authorization |
| server/models/Application.js | Application database schema and ATS evaluation fields |
| server/.env.example | Example environment configuration for backend services |

The existing CV Builder and application functionality were integrated with the ATS implementation. Existing student and employer authentication and application workflows were retained.

## 5. Database Implementation

### Application Model

File: server/models/Application.js

The Application model stores student applications and their corresponding ATS evaluation information.

The application record contains the following information:

| Field | Description |
|---|---|
| studentId | References the student account |
| gigId | References the associated job opportunity |
| status | Current application status |
| matchScore | Percentage-based ATS match score |
| matchExplanation | Explanation of the ATS evaluation |
| matchedSkills | Skills matched between the CV and job requirements |
| missingSkills | Required skills missing from the student's CV |
| createdAt | Application creation timestamp |
| updatedAt | Last modification timestamp |

The application record is associated with the authenticated student and the corresponding job opportunity.

### CV Integration

The ATS retrieves the student's CV from the existing CV collection using the authenticated student's user ID.

The CV information used for evaluation includes:

- Personal information
- Professional summary
- Education
- Skills
- Projects

The CV is associated with the authenticated student account to ensure that the correct profile is used during ATS evaluation.

## 6. ATS Matching Algorithm

File: server/services/atsMatchingService.js

The ATS matching service compares student CV information with employer job requirements.

The service uses OpenRouter to perform AI-based semantic analysis.

### AI-Based Matching

The matching service sends the following information to the AI model:

- Student profile information.
- Employer job requirements.
- Required technical skills.
- Relevant projects and experience.
- Education information.

The AI is instructed to return a structured JSON response containing:

| Field | Description |
|---|---|
| matchScore | Integer percentage between 0 and 100 |
| matchExplanation | Short explanation of the applicant's suitability |
| matchedSkills | List of skills supported by the student's CV and matching the job |
| missingSkills | List of required skills not found in the student's CV |

The service validates the AI response before returning the evaluation result.

The matching score is not based only on the number of matching skills. The AI evaluation also considers relevant projects, experience and education.

### Local Fallback Matching

If the OpenRouter API key is missing, the AI request fails, or the AI returns an invalid response, the system uses a local skill-matching algorithm.

The fallback algorithm performs the following operations:

1. Retrieves the student's CV skills.
2. Retrieves the employer's required skills.
3. Normalizes skill names by converting them to lowercase and removing non-alphanumeric characters.
4. Compares student skills with required skills.
5. Identifies matched skills.
6. Identifies missing skills.
7. Calculates a percentage-based match score.

The fallback score is calculated using:

```text
Match Score = (Matched Skills / Total Required Skills) × 100
```

If no required skills are provided, the fallback score is 0.

The fallback also generates an explanation indicating that local skill matching was used because the AI service was unavailable.

This ensures that failed AI requests do not leave the ATS evaluation without a result.

## 7. Backend Implementation

### Application Controller

File: server/controllers/applicationController.js

The application controller manages student applications and employer applicant evaluation.

The main operations include:

### Create Application

- Receives an application request from an authenticated student.
- Retrieves the associated job opportunity.
- Retrieves the student's CV using the authenticated student ID.
- Extracts relevant CV information.
- Performs ATS matching when a CV is available.
- Saves the application together with its ATS evaluation results.

If the student has not completed a CV, the application can still be created with a default evaluation explanation indicating that the CV is missing.

### Get Student Applications

- Retrieves applications belonging to the authenticated student.
- Includes the corresponding job opportunity information.
- Allows students to follow their application progress.

### Get Employer Applications

- Retrieves job opportunities belonging to the authenticated employer.
- Retrieves applications associated with those opportunities.
- Includes ATS evaluation information for each applicant.
- Returns applicants ordered by ATS match score by default.

### Recalculate ATS Match

- Allows an employer to request a new ATS evaluation for an applicant.
- Verifies that the application belongs to one of the employer's job opportunities.
- Retrieves the latest CV belonging to the applicant.
- Extracts the latest profile information.
- Runs the ATS matching service again.
- Updates the existing application with the new evaluation results.

### Update Application Status

- Allows employers to update the status of an application.
- Verifies that the application belongs to the authenticated employer.
- Saves the updated status in MongoDB.

### Application Routes

File: server/routes/applicationRoutes.js

All application routes use authentication middleware.

Employer routes additionally use employer authorization, while student routes use student authorization.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/applications | Retrieve the authenticated student's applications |
| POST | /api/applications | Submit a new application and perform ATS evaluation |
| GET | /api/applications/employer | Retrieve applicants for the authenticated employer |
| POST | /api/applications/:id/recalculate-match | Recalculate an applicant's ATS match |
| PATCH | /api/applications/:id/status | Update an applicant's status |

## 8. Employer Applications Frontend

File: client/src/features/applications/Applications.jsx

The employer Applications interface provides a centralized view of applicants and their ATS evaluation results.

### Applicant Information

The employer can view:

- Candidate name.
- Candidate email.
- Associated job opportunity.
- ATS match percentage.
- Application date.
- Current application status.

### ATS Match Display

The interface displays the ATS match percentage with visual indicators.

It also displays a match category to help employers understand the evaluation result.

### ATS Evaluation Details

Employers can expand the ATS details section to view:

- AI-generated evaluation explanation.
- Matched skills.
- Missing skills.
- Number of matched skills.
- Evaluation date.

### Recalculate ATS

- Provides a Recalculate ATS button for applicants.
- Sends a request to the backend to perform a new evaluation.
- Uses the latest available student CV information.
- Updates the displayed ATS results after recalculation.

### Applicant Sorting

Employers can sort applicants using their ATS match percentages.

Available sorting options:

- Highest to Lowest
- Lowest to Highest

The sorting functionality allows employers to prioritize applicants with stronger ATS matches or review applicants with lower match percentages.

### Application Status Management

Employers can update application statuses directly from the Applications interface.

Available statuses:

- Applied
- Shortlisted
- Interviewing
- Hired
- Rejected

The updated status is saved through the backend API.

## 9. Student CV Builder Integration

File: client/src/App.jsx

The existing CV Builder was integrated with the authenticated student account.

The integration ensures that the CV Builder uses the authenticated student's ID when loading and saving CV information.

### CV Loading

- Receives the authenticated student account.
- Checks whether the authenticated user ID is available.
- Retrieves the corresponding CV from the backend.
- Loads the student's personal information, education, skills and projects into the CV Builder.

### CV Saving

- Associates CV information with the authenticated student ID.
- Saves the updated CV information through the existing CV API.
- Ensures that the ATS can retrieve the correct CV when the student applies for a job.

This integration prevents CV information from being associated with the wrong student account.

## 10. System Workflow

The overall workflow of this feature is:

1. A student registers or logs into GigCampus.
2. The student completes their profile using the CV Builder.
3. The CV information is saved in MongoDB and associated with the authenticated student.
4. An employer creates and publishes a job opportunity.
5. The student applies for the published opportunity.
6. The backend retrieves the student's CV using the authenticated student ID.
7. The ATS matching service compares the student profile with the employer's job requirements.
8. OpenRouter performs AI-based semantic evaluation.
9. The system validates the AI response and saves the ATS evaluation with the application.
10. If AI evaluation fails, the local fallback matching algorithm generates a result.
11. The employer views the applicant's ATS score and evaluation details.
12. The employer can recalculate the ATS match using the latest CV information.
13. The employer can sort applicants by ATS match percentage.
14. The employer updates the application status.
15. The student follows the updated application status through My Applications.

## 11. Environment Configuration

The following environment variable is required in the server `.env` file for AI-based ATS matching:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
```

The ATS matching service uses the OpenRouter API endpoint:

```text
https://openrouter.ai/api/v1/chat/completions
```

The configured model is:

```text
openrouter/free
```

If the API key is unavailable or the AI service fails, the local fallback matching algorithm is used.

Existing environment variables such as MONGO_URI and JWT_SECRET remain unchanged.

Actual API keys, database credentials and JWT secrets must never be committed to GitHub.

## 12. API Testing

The following endpoints are used to test this feature.

| Test | Method | Endpoint |
|---|---|---|
| Submit application | POST | /api/applications |
| Retrieve student applications | GET | /api/applications |
| Retrieve employer applicants | GET | /api/applications/employer |
| Recalculate ATS match | POST | /api/applications/:id/recalculate-match |
| Update application status | PATCH | /api/applications/:id/status |

The application endpoints require JWT authentication.

Student endpoints require an authenticated student account, while employer endpoints require an authenticated employer account.

## 13. Testing and Verification

The feature was tested using separate student and employer accounts through the GigCampus website interface.

The following tests were performed:

| Test Case | Result |
|---|---|
| Create a new student account | Passed |
| Create a new employer account | Passed |
| Save student CV information | Passed |
| Associate CV with authenticated student | Passed |
| Publish an employer job opportunity | Passed |
| Apply for a published job | Passed |
| Retrieve the correct student's CV | Passed |
| Generate ATS match percentage | Passed |
| Display matched skills | Passed |
| Display missing skills | Passed |
| Display ATS evaluation explanation | Passed |
| Recalculate ATS match | Passed |
| Sort applicants from highest to lowest | Passed |
| Sort applicants from lowest to highest | Passed |
| Update application status | Passed |
| Verify updated status in My Applications | Passed |
| Test multiple student profiles against the same job | Passed |

### Successful ATS Matching Test

During testing, two separate student accounts applied for the same Python Django Developer Intern opportunity.

The ATS generated different match results based on their CV information.

The first student received a 65% match with three matched skills.

The second student received a 0% match because none of the required skills were found in the CV.

The employer was able to view the evaluation explanations, matched skills and missing skills for both applicants.

### Applicant Sorting Test

The employer Applications page was tested using both sorting options.

- Highest to Lowest: Applicants with higher ATS scores appeared first.
- Lowest to Highest: Applicants with lower ATS scores appeared first.

Both sorting options worked as expected.

### Application Status Test

The employer updated an applicant's status from Applied to Shortlisted.

The updated status was successfully reflected in the student's My Applications section.

## 14. Limitations

- AI-based ATS evaluation depends on the availability of the OpenRouter API.
- AI-generated match scores may vary depending on the model response.
- The local fallback algorithm evaluates skill matches only and does not perform semantic analysis of projects or education.
- When no CV is available, the application can still be created, but a meaningful ATS evaluation requires the student to complete their CV.
- The local fallback score is based on exact normalized skill comparisons rather than broader semantic similarity.
- The feature provides evaluation assistance; the final hiring decision remains with the employer.

## 15. Conclusion

The ATS-Based CV Matching and Applicant Evaluation feature introduces automated applicant evaluation into the GigCampus recruitment workflow.

The implementation integrates student CV information with employer job requirements and uses OpenRouter AI to generate percentage-based match scores, matched skills, missing skills and evaluation explanations.

A local fallback matching algorithm ensures that ATS evaluation can continue even when the external AI service is unavailable.

The employer Applications interface provides ATS evaluation details, recalculation, applicant sorting and application status management.

The feature was tested using separate student and employer accounts, including CV integration, application submission, ATS evaluation, applicant sorting and application status updates.

Contributor: Mahadiul Hasan
Student ID: 23101024
Project: GigCampus
Module: Module 2
Feature: Feature 2 - ATS Matching Algorithm
