# GigCampus
University-to-B2B Micro-Consulting &amp; Outsourcing Platform
Problem Identification & Clarification:
University students in Bangladesh face a massive "experience gap," graduating with high CGPAs but lacking verifiable, practical skills, leading to high youth unemployment. Simultaneously, local Small and Medium Enterprises (SMEs) struggle to afford full-time digital marketing, software development, or data entry agencies. GigCampus bridges this gap by providing a localized, verified micro-gig and internship marketplace. It enables SMEs to outsource small projects to students, utilizing AI-assisted job scoping, automated escrow payments, and verifiable skill portfolios to build trust and solve the academic-to-industry gap. 


Tech Stack: 
● Language: JavaScript
● Framework: React, Express, Node.js
● Styling: TailwindCSS
● Database: MongoDB
● ORM: Mongoose
● Deployment: Vercel


Functional requirements:
Module 1:
[23101106] Students can build a dynamic digital CV by entering their education, skills, and projects, which integrates an external AI Grammar and spelling check (e.g., LanguageTool API) before generating a downloadable profile.
Students can sync their external developer or design portfolios automatically by linking their public repositories, fetching their top languages and commit history via an external API (e.g., GitHub REST API).
SME employers can post micro-gigs or internships using an AI-assisted Job Description (JD) Enhancer, which converts plain text requirements into structured, professional job postings using an external AI API (e.g., OpenAI/Gemini).
[23101024] - Students can search for gigs using filters or manually based on their qualification criteria (e.g., skill tags - python/react/javascript, job type - remote/on-site etc, experience level, minimum stipend etc) and as well as save their search criteria to receive automated alerts such as SMS/Email alerts when new matching gigs are posted, utilizing an EMAIL/SMS external API (e.g., Resend/Brevo/SendGrid etc).


Module 2:
Students have an Application Kanban Board dashboard to track the real-time status of all their gig applications (Applied, Shortlisted, Interviewing, Hired, Rejected).
The system features an ATS (Applicant Tracking System) matching algorithm that automatically compares a student's profile tags with the employer's job requirements, assigning a percentage-based "Match Score" to rank applicants.
SME employers possess an ATS Candidate Dashboard to filter applicants by major, match score, and past ratings, allowing them to drag and drop candidates through hiring stages.
Employers can create structured project milestones (e.g., "Draft 1", "Final Code") for hired students, providing a dedicated interface for students to upload their task files directly to specific milestones for employer review.

Module 3:
The platform integrates a Plagiarism and AI-Code Scanner for student submissions, automatically scanning uploaded text/code files to ensure authenticity before the employer reviews them, utilizing an external API (e.g., Copyleaks).
Upon successful completion of a gig or internship, the system automatically overlays the student's name, SME name, and dates onto a dynamic completion certificate image using an external API (e.g., Cloudinary).
Employers must fund a Gig Budget Escrow before a student begins work. The platform locks the stipend securely using an external payment gateway (e.g., SSLCommerz, Stripe, or bKash).
The system features a Milestone Auto-Release and platform wallet; when an employer approves a submitted task, funds are automatically transferred from escrow to the student's withdrawable wallet, deducting the platform commission.
Both parties must complete a Two-Way Rating and Review form (1-5 stars) after a project concludes. These ratings aggregate into a public "Trust Score" visible on both the student's CV and the employer's company page.
The system automates digital invoicing, generating downloadable, compliant B2B tax receipts for the SME's accounting and a finalized earnings ledger for the student upon payment release.
The platform features a public University Talent Analytics Leaderboard, gamifying the ecosystem by ranking Bangladeshi universities based on the total earnings and average ratings of their active students.
Employers and hired students can utilize a real-time, in-browser chat workspace with file attachment capabilities for project communication, eliminating the need for external messaging apps.
Common Workflows: Dual-role registration and login (email, phone OTP, Google OAuth), role management (Student vs. Employer), profile management, basic identity verification (uploading University ID or Trade License), and admin activities (user banning, manual dispute handling, and viewing platform transaction analytics).
