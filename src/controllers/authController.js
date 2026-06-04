import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { memoryUsers } from '../config/memoryDb.js';

// Helper to generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'super_secret_jwt_key_12345', {
    expiresIn: '30d',
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please add all fields' });
    }

    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      // Check if user exists by email
      const emailExists = await User.findOne({ email });
      if (emailExists) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      // Check if user exists by username
      const usernameExists = await User.findOne({ username });
      if (usernameExists) {
        return res.status(400).json({ success: false, message: 'Username is already taken' });
      }

      // Create user
      const user = await User.create({
        username,
        email,
        password,
      });

      if (user) {
        return res.status(201).json({
          success: true,
          data: {
            _id: user.id,
            username: user.username,
            email: user.email,
            token: generateToken(user._id),
          },
        });
      } else {
        return res.status(400).json({ success: false, message: 'Invalid user data' });
      }
    } else {
      console.log('MongoDB Offline. Performing In-Memory User Registration Fallback...');
      
      const emailExists = memoryUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (emailExists) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      const usernameExists = memoryUsers.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (usernameExists) {
        return res.status(400).json({ success: false, message: 'Username is already taken' });
      }

      // Hash password manually for the mock store
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const mockId = new mongoose.Types.ObjectId().toString();
      const newUser = {
        _id: mockId,
        username,
        email,
        password: hashedPassword,
        createdAt: new Date(),
      };

      memoryUsers.push(newUser);

      return res.status(201).json({
        success: true,
        data: {
          _id: newUser._id,
          username: newUser.username,
          email: newUser.email,
          token: generateToken(newUser._id),
        },
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      // Check for user email
      const user = await User.findOne({ email });

      if (user && (await user.matchPassword(password))) {
        return res.json({
          success: true,
          data: {
            _id: user.id,
            username: user.username,
            email: user.email,
            token: generateToken(user._id),
          },
        });
      }
    } else {
      console.log('MongoDB Offline. Performing In-Memory User Login Fallback...');
      
      const user = memoryUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (user && (await bcrypt.compare(password, user.password))) {
        return res.json({
          success: true,
          data: {
            _id: user._id,
            username: user.username,
            email: user.email,
            token: generateToken(user._id),
          },
        });
      }
    }

    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get user data
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      data: req.user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
