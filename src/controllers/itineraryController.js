import Itinerary from '../models/Itinerary.js';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { generateItineraryFromDocs } from '../services/geminiService.js';
import { memoryItineraries } from '../config/memoryDb.js';

// @desc    Generate new itinerary from documents
// @route   POST /api/itineraries/generate
// @access  Private
export const generateItinerary = async (req, res) => {
  try {
    const files = req.files;
    const { notes } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({ success: false, message: 'Please upload at least one document' });
    }

    console.log(`Processing ${files.length} travel documents...`);
    const aiResult = await generateItineraryFromDocs(files, notes);

    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      // Create the Itinerary record in MongoDB
      const itinerary = await Itinerary.create({
        userId: req.user._id,
        title: aiResult.title || 'My AI Trip',
        destination: aiResult.destination || 'Unknown Destination',
        startDate: new Date(aiResult.startDate || Date.now()),
        endDate: new Date(aiResult.endDate || Date.now() + 3 * 24 * 60 * 60 * 1000), // Default 3 days
        bookings: aiResult.bookings || [],
        schedule: aiResult.schedule || [],
        packingList: aiResult.packingList || [],
      });

      return res.status(201).json({
        success: true,
        data: itinerary,
      });
    } else {
      console.log('MongoDB Offline. Creating In-Memory Itinerary Fallback...');
      
      const mockId = new mongoose.Types.ObjectId().toString();
      const mockShareId = crypto.randomBytes(8).toString('hex');
      
      const newItinerary = {
        _id: mockId,
        userId: req.user._id,
        title: aiResult.title || 'My AI Trip',
        destination: aiResult.destination || 'Unknown Destination',
        startDate: new Date(aiResult.startDate || Date.now()),
        endDate: new Date(aiResult.endDate || Date.now() + 3 * 24 * 60 * 60 * 1000),
        bookings: aiResult.bookings || [],
        schedule: aiResult.schedule || [],
        packingList: aiResult.packingList || [],
        shareId: mockShareId,
        isPublic: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      memoryItineraries.push(newItinerary);

      return res.status(201).json({
        success: true,
        data: newItinerary,
      });
    }
  } catch (error) {
    console.error('Error generating itinerary:', error);
    return res.status(500).json({ success: false, message: error.message || 'Error processing travel documents' });
  }
};

// @desc    Get all itineraries for logged-in user
// @route   GET /api/itineraries
// @access  Private
export const getItineraries = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      const itineraries = await Itinerary.find({ userId: req.user._id }).sort({ createdAt: -1 });
      return res.status(200).json({
        success: true,
        count: itineraries.length,
        data: itineraries,
      });
    } else {
      console.log('MongoDB Offline. Fetching In-Memory Itineraries...');
      const userItineraries = memoryItineraries
        .filter((item) => item.userId.toString() === req.user._id.toString())
        .sort((a, b) => b.createdAt - a.createdAt);

      return res.status(200).json({
        success: true,
        count: userItineraries.length,
        data: userItineraries,
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single itinerary by ID
// @route   GET /api/itineraries/:id
// @access  Private
export const getItineraryById = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    let itinerary;
    if (isConnected) {
      itinerary = await Itinerary.findById(req.params.id);
    } else {
      itinerary = memoryItineraries.find((item) => item._id === req.params.id);
    }

    if (!itinerary) {
      return res.status(404).json({ success: false, message: 'Itinerary not found' });
    }

    // Check ownership
    if (itinerary.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this itinerary' });
    }

    return res.status(200).json({
      success: true,
      data: itinerary,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update itinerary (e.g. edit schedule details manually)
// @route   PUT /api/itineraries/:id
// @access  Private
export const updateItinerary = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      let itinerary = await Itinerary.findById(req.params.id);

      if (!itinerary) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to update this itinerary' });
      }

      itinerary = await Itinerary.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });

      return res.status(200).json({
        success: true,
        data: itinerary,
      });
    } else {
      console.log('MongoDB Offline. Updating In-Memory Itinerary...');
      const itineraryIdx = memoryItineraries.findIndex((item) => item._id === req.params.id);

      if (itineraryIdx === -1) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      const itinerary = memoryItineraries[itineraryIdx];

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to update this itinerary' });
      }

      // Update fields
      const updatedItinerary = {
        ...itinerary,
        ...req.body,
        updatedAt: new Date(),
      };

      memoryItineraries[itineraryIdx] = updatedItinerary;

      return res.status(200).json({
        success: true,
        data: updatedItinerary,
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete itinerary
// @route   DELETE /api/itineraries/:id
// @access  Private
export const deleteItinerary = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      const itinerary = await Itinerary.findById(req.params.id);

      if (!itinerary) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to delete this itinerary' });
      }

      await Itinerary.findByIdAndDelete(req.params.id);

      return res.status(200).json({
        success: true,
        message: 'Itinerary deleted successfully',
      });
    } else {
      console.log('MongoDB Offline. Deleting In-Memory Itinerary...');
      const itineraryIdx = memoryItineraries.findIndex((item) => item._id === req.params.id);

      if (itineraryIdx === -1) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      const itinerary = memoryItineraries[itineraryIdx];

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to delete this itinerary' });
      }

      memoryItineraries.splice(itineraryIdx, 1);

      return res.status(200).json({
        success: true,
        message: 'Itinerary deleted successfully',
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle itinerary public sharing status
// @route   PATCH /api/itineraries/:id/share
// @access  Private
export const toggleShareItinerary = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected) {
      const itinerary = await Itinerary.findById(req.params.id);

      if (!itinerary) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to share this itinerary' });
      }

      itinerary.isPublic = !itinerary.isPublic;
      await itinerary.save();

      return res.status(200).json({
        success: true,
        data: {
          isPublic: itinerary.isPublic,
          shareId: itinerary.shareId,
        },
      });
    } else {
      console.log('MongoDB Offline. Toggling In-Memory Itinerary Sharing...');
      const itineraryIdx = memoryItineraries.findIndex((item) => item._id === req.params.id);

      if (itineraryIdx === -1) {
        return res.status(404).json({ success: false, message: 'Itinerary not found' });
      }

      const itinerary = memoryItineraries[itineraryIdx];

      // Check ownership
      if (itinerary.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to share this itinerary' });
      }

      itinerary.isPublic = !itinerary.isPublic;
      itinerary.updatedAt = new Date();

      return res.status(200).json({
        success: true,
        data: {
          isPublic: itinerary.isPublic,
          shareId: itinerary.shareId,
        },
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get public shared itinerary
// @route   GET /api/itineraries/public/:shareId
// @access  Public
export const getPublicItinerary = async (req, res) => {
  try {
    const isConnected = mongoose.connection.readyState === 1;

    let itinerary;
    if (isConnected) {
      itinerary = await Itinerary.findOne({ shareId: req.params.shareId });
    } else {
      itinerary = memoryItineraries.find((item) => item.shareId === req.params.shareId);
    }

    if (!itinerary) {
      return res.status(404).json({ success: false, message: 'Shared itinerary not found' });
    }

    if (!itinerary.isPublic) {
      return res.status(403).json({ success: false, message: 'This itinerary is private' });
    }

    return res.status(200).json({
      success: true,
      data: itinerary,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
