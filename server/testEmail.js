require("dotenv").config();

const { sendEmail } = require("./services/emailService");

const testEmail = async () => {
  try {
    await sendEmail({
      to: process.env.TEST_EMAIL,
      subject: "GigCampus Email Test",
      html: `
        <h2>Welcome to GigCampus!</h2>
        <p>Your email notification system is working.</p>
        <p>This is a test email from GigCampus.</p>
      `,
    });

    console.log("Test email completed!");
  } catch (error) {
    console.error("Test failed:", error.message);
  }
};

testEmail();
