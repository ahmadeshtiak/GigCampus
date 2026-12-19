# GigCampus - Module 3, Feature 4
## Electronic Contract Signing and Verification System

**Contributor:** Mahadiul Hasan
**Student ID:** 23101024
**Project:** GigCampus
**Module:** Module 3
**Feature:** Feature 4 - Electronic Contract Signing and Verification System

## 1. Feature Overview

The Electronic Contract Signing and Verification feature enables employers and hired students to formalize their agreements into downloadable PDF documents.

The feature integrates with the AI-Assisted Digital Contract Management system implemented in Module 3, Feature 3.

After the contract has been reviewed, each party must upload an image of their handwritten signature and review the agreed contract revision before confirming their agreement.

The system records both signatures and confirmation timestamps.

A contract is finalized only after both parties have confirmed the same contract revision.

The system then automatically generates a signed PDF document, stores it privately in MongoDB and prevents further modifications to the finalized agreement.

Both employers and hired students can access and download the finalized PDF through their respective dashboards from the same Digital Contracts page.

## 2. Feature Objectives

- Allow employers to upload handwritten signature images.
- Allow hired students to upload handwritten signature images.
- Validate uploaded signature images.
- Associate uploaded signatures with the correct contract revision.
- Allow both parties to review the agreed contract before confirming.
- Require explicit confirmation from each participant.
- Record signature upload and confirmation timestamps.
- Prevent confirmation of outdated contract revisions.
- Ensure both participants confirm the same agreement.
- Automatically finalize contracts after both parties have confirmed.
- Automatically generate signed PDF documents.
- Store signature images and finalized PDFs privately.
- Prevent modifications to finalized contracts.
- Allow both parties to download finalized agreements.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| React | Signature upload and agreement confirmation interface |
| JavaScript | Frontend and backend application logic |
| CSS | Signature and confirmation interface styling |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Store signatures and finalized PDF documents |
| Mongoose | Database schemas and operations |
| JWT | Authentication and participant identification |
| Axios | Frontend API communication |
| Multer | Signature image uploads |
| PNGJS | PNG image decoding and validation |
| JPEG-JS | JPEG image decoding and validation |
| PDFKit | Signed PDF document generation |
| Express Rate Limit | Signing request rate limiting |
| Node.js Test Runner | Automated backend testing |

## 4. Files Implemented

The following files contain the implementation and integration work for this feature.

| File | Responsibility |
|---|---|
| client/src/features/contracts/Contracts.jsx | Signature upload, agreement confirmation and PDF download interface |
| client/src/features/contracts/contracts.css | Styling for signature and confirmation components |
| client/src/App.jsx | Digital Contracts integration with the student dashboard |
| client/src/features/gigs/EmployerApp.jsx | Digital Contracts integration with the employer dashboard |
| server/models/Contract.js | Signature references, confirmation timestamps and finalization information |
| server/models/ContractArtifact.js | Private signature and PDF file storage |
| server/controllers/contractSigningController.js | Signature uploads, agreement confirmations, finalization and PDF downloads |
| server/services/contractPdfService.js | Signature image validation and PDF generation |
| server/routes/contractRoutes.js | Protected electronic signing API endpoints |
| server/utils/contractAccess.js | Contract authorization and revision verification |
| server/tests/contractPdfService.test.js | Signature validation and PDF generation testing |
| server/package.json | Backend dependencies |
| server/package-lock.json | Backend dependency version information |
| server/server.js | Registers the Digital Contracts API routes |

The existing Contract model and Digital Contracts interface from Module 3, Feature 3 are reused.

Electronic contract signing and PDF generation are implemented through dedicated backend controllers and services.

## 5. Database Implementation

### Contract Model Integration

File: server/models/Contract.js

The existing Contract model stores electronic signing and finalization information.

The following fields are used by this feature:

| Field | Description |
|---|---|
| employerId | References the employer account |
| studentId | References the hired student account |
| revision | Current contract revision |
| status | Current contract status |
| employerSignature | Employer signature and confirmation information |
| studentSignature | Student signature and confirmation information |
| pdfFileId | Reference to the finalized PDF |
| finalizedAt | Contract finalization timestamp |

### Signature Information

Both employerSignature and studentSignature contain the following fields:

| Field | Description |
|---|---|
| fileId | Reference to the uploaded signature image |
| uploadedAt | Signature upload timestamp |
| confirmedAt | Agreement confirmation timestamp |
| revision | Contract revision associated with the signature |

Each signature is linked to a particular contract revision.

The confirmation timestamp is initially empty and is recorded when the participant explicitly accepts the agreement.

If the contract is revised or a new change request is submitted before finalization, existing signature references and confirmations are invalidated.

### ContractArtifact Model

File: server/models/ContractArtifact.js

The ContractArtifact model stores uploaded signature images and generated PDF documents privately in MongoDB.

The model contains the following fields:

| Field | Description |
|---|---|
| contractId | References the associated contract |
| revision | Contract revision associated with the stored file |
| kind | Identifies the type of stored file |
| contentType | Stored file content type |
| data | Binary file data |
| createdAt | File creation timestamp |
| updatedAt | Last modification timestamp |

The supported artifact types are:

- employerSignature
- studentSignature
- pdf

The supported stored content types are:

- image/png
- application/pdf

The maximum stored artifact size is 12 MB.

Binary file data is excluded from ordinary database queries and is explicitly retrieved when required by authorized backend operations.

Signature images and generated PDFs are not stored in a publicly accessible folder.

## 6. Electronic Signing Frontend

File: client/src/features/contracts/Contracts.jsx

The electronic signing functionality is available through the existing Digital Contracts page.

### Employer Dashboard

URL:

http://localhost:5173/employer/contracts

### Student Dashboard

URL:

http://localhost:5173/contracts

The Signatures and confirmation section becomes available when the contract enters the signing stage.

### Signature Status Display

The frontend displays separate signature and confirmation information for the employer and student.

Available signature statuses include:

- Awaiting signature.
- Signature uploaded.
- Confirmed.

After confirmation, the corresponding participant's confirmation timestamp is displayed.

### Signature Upload Interface

Each participant can:

- Select a handwritten signature image.
- Upload the selected signature.
- View the upload status of their signature.

### Agreement Confirmation Interface

Each participant must select the following acceptance checkbox:

"I have reviewed and accept this contract revision."

After uploading a valid signature and selecting the acceptance checkbox, the participant can confirm the contract.

### Finalized Contract Interface

Once both parties have confirmed and PDF generation has completed:

- The contract status changes to Finalized.
- Contract details are displayed in read-only mode.
- Both participants' confirmation information is displayed.
- A Contract finalized message is displayed.
- The Download PDF option becomes available.

Both participants can use the Refresh button to retrieve the latest confirmation and finalization status.

## 7. Backend Implementation

### Contract Signing Controller

File: server/controllers/contractSigningController.js

The controller implements the following operations:

| Function | Description |
|---|---|
| uploadSignature | Validates and stores the participant's signature |
| confirmContract | Records explicit agreement confirmation |
| retryFinalization | Retries PDF generation if finalization temporarily fails |
| downloadContractPdf | Retrieves and downloads the finalized PDF |

### Contract Signing Helper Functions

| Function | Description |
|---|---|
| signatureField | Determines which signature field belongs to the authenticated participant |
| verifySigningStage | Checks whether the contract is accepting signatures |
| isConfirmed | Checks whether a signature has been confirmed for the current revision |
| bothConfirmed | Checks whether both participants have confirmed the same revision |
| getSignatureArtifact | Retrieves the private signature image associated with the revision |
| finishFinalization | Generates the final PDF and finalizes the contract |

### Contract Signing Routes

File: server/routes/contractRoutes.js

All electronic contract signing endpoints are protected using authentication middleware.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/contracts/:id/signature | Upload a handwritten signature |
| POST | /api/contracts/:id/confirm | Confirm the current contract revision |
| POST | /api/contracts/:id/finalize | Retry contract finalization |
| GET | /api/contracts/:id/pdf | Download the finalized contract PDF |

Signature uploads, confirmation requests and finalization requests are rate limited to 15 requests per minute per authenticated user.

## 8. Handwritten Signature Upload and Validation

Files:

- server/controllers/contractSigningController.js
- server/services/contractPdfService.js

Each participant must upload an image of their handwritten signature before confirming the contract.

### Signature File Requirements

| Requirement | Value |
|---|---|
| Supported file formats | PNG and JPEG |
| Maximum upload size | 2 MB |
| Maximum image width | 2000 pixels |
| Maximum image height | 2000 pixels |

### Signature Upload Process

1. The participant selects a signature image.
2. The frontend sends the image and current contract revision to the backend.
3. Multer receives the uploaded image in memory.
4. The backend verifies the participant's authorization.
5. The backend verifies the current contract status and revision.
6. The image content and dimensions are validated.
7. The accepted image is converted to PNG format.
8. The signature image is stored privately in MongoDB.
9. The uploaded signature is associated with the participant and current revision.
10. The frontend displays the updated signature status.

### Signature Image Validation

The normalizeSignature function validates the uploaded file before storage.

The system rejects:

- Missing signature images.
- Unsupported image formats.
- Invalid or corrupted image content.
- Files exceeding the maximum upload size.
- Images exceeding the permitted dimensions.

The system validates actual image content rather than relying only on the selected filename.

### Signature Ownership

Each participant can only upload their own signature.

Employers cannot upload or confirm signatures on behalf of students.

Students cannot upload or confirm signatures on behalf of employers.

A signature cannot be replaced after its participant has confirmed the current contract revision.

## 9. Contract Confirmation and Verification

The agreement confirmation process requires both participants to explicitly accept the current contract revision.

### Individual Confirmation

When a participant confirms the agreement, the backend validates:

- The authenticated user.
- The participant's association with the contract.
- The current contract status.
- The current contract revision.
- The associated hired application.
- The existence of a valid uploaded signature.
- The participant's explicit acceptance.

The confirmation timestamp is then recorded in MongoDB.

### Dual Confirmation

The agreement is not finalized after only one participant has confirmed.

The bothConfirmed function checks that:

- The employer has uploaded a signature.
- The employer has confirmed the agreement.
- The student has uploaded a signature.
- The student has confirmed the agreement.
- Both confirmations belong to the same current contract revision.

Once these conditions are satisfied, the contract proceeds to finalization.

### Contract Revision Verification

Each signature and confirmation is linked to the current contract revision.

If the contract revision changes before finalization, previous signatures and confirmations cannot be reused.

Participants must review the updated agreement and upload and confirm their signatures again.

This prevents outdated agreements from being finalized using earlier confirmations.

## 10. PDF Generation

File: server/services/contractPdfService.js

The system uses PDFKit to automatically generate a signed PDF document after both parties have confirmed the agreement.

### PDF Document Content

The generated PDF includes:

- GigCampus heading.
- Digital Contract title.
- Contract ID.
- Contract revision number.
- Employer name.
- Student name.
- Project title.
- Project description and deliverables.
- Total payment amount.
- Project deadline.
- Payment schedule.
- Terms and conditions.
- Employer handwritten signature image.
- Student handwritten signature image.
- Employer confirmation timestamp.
- Student confirmation timestamp.
- Electronic confirmation statement.

### PDF Generation Process

1. The backend verifies that both participants have confirmed the same contract revision.
2. The contract status changes to Finalizing.
3. The contract information is retrieved.
4. Employer and student names are retrieved.
5. Both stored signature images are retrieved.
6. PDFKit generates the signed agreement document.
7. The generated PDF is collected as binary data.
8. The PDF is stored privately in the ContractArtifact collection.
9. The stored PDF is associated with the contract.
10. The contract finalization timestamp is recorded.
11. The contract status changes to Finalized.

A permanent PDF artifact is associated with the contract to prevent duplicate finalized documents.

### PDF Storage

The generated PDF is stored as binary data in MongoDB.

The maximum PDF size is 12 MB.

The finalized PDF is not exposed through a public file URL.

### PDF Download

The downloadContractPdf function verifies that:

- The authenticated user is an authorized contract participant.
- The agreement has been finalized.
- The corresponding PDF artifact exists.
- The PDF belongs to the finalized contract revision.

The document is returned as a downloadable PDF attachment.

Private contract downloads use non-caching response headers.

## 11. Contract Finalization and Protection

### Signing Stage Statuses

| Status | Description |
|---|---|
| Awaiting Confirmation | The reviewed contract is accepting signatures and confirmations |
| Finalizing | Both parties have confirmed and PDF generation is in progress |
| Finalized | The signed agreement has been completed and locked |

### Finalized Contract Protection

Once a contract enters Finalizing or Finalized status, its content is protected against further editing.

The finalized contract cannot receive:

- Contract content modifications.
- New contract revisions.
- Additional change requests.
- Signature replacements.

This maintains consistency between the saved contract information and the downloaded PDF document.

### Finalization Error Handling

If PDF generation fails temporarily, both participants' confirmations are preserved.

The agreement remains in Finalizing status.

Either authorized participant can retry finalization without uploading or confirming their signatures again.

The contract changes to Finalized only after the generated PDF has been successfully stored.

## 12. Authentication and Access Control

File: server/utils/contractAccess.js

The feature uses the existing JWT authentication mechanism to identify employers and students.

The following access control and validation measures are implemented:

- Electronic signing endpoints require authentication.
- Only the associated employer and student can access signing functionality.
- Each participant can only manage their own signature.
- Signature content and file size are validated.
- Agreement confirmation requires explicit acceptance.
- Contract revisions are validated before confirmation.
- Both parties must confirm the same revision.
- Signature images and PDFs are stored privately.
- Users cannot download another participant's contract.
- Finalized contracts cannot be modified through the contract API.
- Mongoose optimistic concurrency protects against conflicting simultaneous confirmations.

## 13. System Workflow

The overall workflow of this feature is:

1. The employer creates and prepares the contract through Module 3, Feature 3.
2. Both parties review the proposed agreement.
3. The employer resolves pending change requests.
4. The employer requests final confirmation.
5. The contract enters Awaiting Confirmation status.
6. The employer uploads a handwritten signature.
7. The student uploads a handwritten signature.
8. The employer reviews and confirms the agreement.
9. The student reviews and confirms the agreement.
10. The system verifies both confirmations.
11. The contract enters Finalizing status.
12. The system automatically generates the signed PDF.
13. The PDF is stored privately in MongoDB.
14. The contract enters Finalized status.
15. The employer and student can download the finalized PDF.

The signature uploads and confirmations do not need to occur in a particular participant order.

Both participants must complete their own required operations before finalization.

### Signing Workflow Diagram

```text
Awaiting Confirmation
          |
          v
Employer and Student
Upload Their Signatures
          |
          v
Both Participants Review
and Accept the Agreement
          |
          v
Verify Both Confirmations
and Contract Revision
          |
          v
Finalizing
          |
          v
Generate and Store PDF
          |
          v
Finalized
          |
          v
Download Signed PDF
```

## 14. Environment Configuration

The feature uses the existing backend environment configuration.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

No additional external API key is required for electronic signing or PDF generation.

PDFKit generates the signed PDF directly through the backend.

The existing OpenRouter configuration is used by Module 3, Feature 3 and is not required by the electronic signing service.

Actual database credentials and JWT secrets must never be committed to GitHub.

## 15. Running the Project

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

The required PDF and image processing dependencies are included in the existing backend package.json file.

## 16. Testing and Verification

The feature was tested using separate employer and student accounts through the GigCampus website interface.

The following tests were performed:

| Test Case | Result |
|---|---|
| Request final contract confirmation | Passed |
| Display the signature upload interface | Passed |
| Upload employer handwritten signature | Passed |
| Upload student handwritten signature | Passed |
| Display uploaded signature statuses | Passed |
| Enable confirmation after explicit acceptance | Passed |
| Confirm agreement as an employer | Passed |
| Maintain Awaiting Confirmation status after employer confirmation | Passed |
| View employer confirmation from student dashboard | Passed |
| Confirm agreement as a student | Passed |
| Record both confirmation timestamps | Passed |
| Automatically finalize the contract | Passed |
| Generate the signed contract PDF | Passed |
| Display finalized contract information | Passed |
| Display finalized contract details in read-only mode | Passed |
| Display PDF download option on both dashboards | Passed |
| Verify both signature images in the generated PDF | Passed |

### Successful Electronic Signing Test

During testing, an employer and hired student reviewed and confirmed a website development agreement.

The agreement contained the following information:

| Field | Test Data |
|---|---|
| Employer | Contracts Test |
| Student | Contract Test Student |
| Project | Contract Testing 2 (m3-f3) - Website Development Project |
| Total Payment | BDT 5,000 |
| Project Deadline | January 15, 2027 |

Both participants uploaded their handwritten signature images.

The employer confirmed the agreement first.

The contract remained in Awaiting Confirmation status because the student had not yet confirmed.

After the student confirmed the agreement, the system automatically generated the signed PDF and finalized the contract.

The finalized agreement was successfully displayed in both the student and employer dashboards.

### Successful PDF Generation Test

The generated PDF was inspected and contained:

- Employer and student information.
- Contract revision.
- Project details.
- Total payment and project deadline.
- Payment schedule.
- Terms and conditions.
- Both handwritten signature images.
- Both confirmation timestamps.

The finalized agreement was available for download through the Digital Contracts page.

### Automated Backend Testing

File: server/tests/contractPdfService.test.js

The following automated tests were performed:

| Test Case | Result |
|---|---|
| Accept a valid PNG signature | Passed |
| Reject invalid signature content | Passed |
| Reject signature files over 2 MB | Passed |
| Generate a signed contract PDF | Passed |

Run the backend test suite:

```bash
cd server
npm.cmd test
```

The complete backend test suite produced the following results during testing:

```text
Tests: 61
Passed: 61
Failed: 0
Cancelled: 0
Skipped: 0
Todo: 0
```

### Frontend Build Verification

The frontend production build was tested using:

```bash
cd client
npm.cmd run build
```

The production build completed successfully.

### Additional Verification

The demonstrated agreement was finalized at Revision 1.

Testing the invalidation of previously confirmed signatures after a saved contract revision remains an additional verification step.

## 17. Limitations

- Handwritten signature uploads are limited to PNG and JPEG formats.
- Signature images cannot exceed 2 MB.
- The maximum generated PDF size is 12 MB.
- Electronic signing uses signature images and authenticated user confirmations rather than cryptographic digital signatures.
- The system verifies contract participants, signature records and confirmations but does not independently verify handwriting authenticity.
- Confirmation updates from the other participant may require the Refresh button.
- The current PDF generation uses built-in fonts, which may limit support for certain languages.
- Signature storage does not independently establish legal enforceability.
- Contract finalization does not automatically release payments.
- Payment gateway integration and wallet functionality belong to Module 3, Feature 5.

## 18. Conclusion

The Electronic Contract Signing and Verification feature introduces electronic agreement confirmation and signed PDF generation into GigCampus.

The implementation allows employers and hired students to upload handwritten signatures, review agreed contract revisions and explicitly confirm their agreements.

The system records both participants' signatures and confirmations and finalizes the agreement only when both parties have confirmed the same revision.

PDFKit automatically generates the signed contract document, which is stored privately in MongoDB.

Finalized agreements are protected against further modifications and can be downloaded by both authorized participants through their respective dashboards.

The feature was tested using separate employer and student accounts, signature uploads, dual confirmation, automatic contract finalization, PDF generation and automated backend testing.

Contributor: Mahadiul Hasan
Student ID: 23101024
Project: GigCampus
Module: Module 3
Feature: Feature 4 - Electronic Contract Signing and Verification System