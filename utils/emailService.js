//USE  RESEND  TO  SEND  VARIFICATION EMAIL//.....LOGIC...////

// const { Resend } = require("resend");

// const resend = new Resend(process.env.RESEND_API_KEY);

// async function sendVerificationEmail(email, verificationUrl) {
//     const result = await resend.emails.send({
//         from: "TodoFlow <onboarding@resend.dev>",
//         to: [email],
//         subject: "Verify Your TodoFlow Email",

//         html: `
//             <h2>Welcome to TodoFlow!</h2>

//             <p>Thank you for creating your account.</p>

//             <p>Please click the button below to verify your email:</p>

//             <a href="${verificationUrl}"
//                style="
//                  display:inline-block;
//                  padding:12px 20px;
//                  background:#2563eb;
//                  color:white;
//                  text-decoration:none;
//                  border-radius:6px;
//                ">
//                 Verify Email
//             </a>

//             <p>This verification link will expire in 15 minutes.</p>
//         `
//     });

//     if (result.error) {
//         throw new Error(result.error.message);
//     }

//     return result.data;
// }

// module.exports = sendVerificationEmail;


//USE       NODEMAILER      TO  SEND   OTP   VERIFICATION ..LOGIC..//


const nodemailer = require("nodemailer");

// 1. Create SMTP transporter
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: false,

    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});


async function sendOTPEmail(email, otp) {
    const result = await transporter.sendMail({
        from: `"TodoFlow" <${process.env.SMTP_USER}>`,
        to: email,
        subject: "Your TodoFlow Verification Code",

        html: `
            <h2>Welcome to TodoFlow!</h2>

            <p>Your email verification code is:</p>

            <h1 style="letter-spacing: 5px;">
                ${otp}
            </h1>

            <p>This OTP will expire in 5 minutes.</p>

            <p>Please do not share this code with anyone.</p>
        `
    });

    return result;
}


module.exports = sendOTPEmail;