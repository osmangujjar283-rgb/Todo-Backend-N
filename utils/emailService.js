const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendVerificationEmail(email, verificationUrl) {
    const result = await resend.emails.send({
        from: "TodoFlow <onboarding@resend.dev>",
        to: [email],
        subject: "Verify Your TodoFlow Email",

        html: `
            <h2>Welcome to TodoFlow!</h2>

            <p>Thank you for creating your account.</p>

            <p>Please click the button below to verify your email:</p>

            <a href="${verificationUrl}"
               style="
                 display:inline-block;
                 padding:12px 20px;
                 background:#2563eb;
                 color:white;
                 text-decoration:none;
                 border-radius:6px;
               ">
                Verify Email
            </a>

            <p>This verification link will expire in 15 minutes.</p>
        `
    });

    if (result.error) {
        throw new Error(result.error.message);
    }

    return result.data;
}

module.exports = sendVerificationEmail;