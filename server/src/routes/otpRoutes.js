'use strict';

const express = require('express');
const { issueAndSendOtp, verifyOtpCode } = require('../services/otpService');

const router = express.Router();

router.post('/send', async (req, res, next) => {
  try {
    const result = await issueAndSendOtp(req.body?.email);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/resend', async (req, res, next) => {
  try {
    const result = await issueAndSendOtp(req.body?.email);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/verify', async (req, res, next) => {
  try {
    const result = await verifyOtpCode(req.body?.email, req.body?.otp);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
