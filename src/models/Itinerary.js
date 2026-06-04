import mongoose from 'mongoose';
import crypto from 'crypto';

const activitySchema = new mongoose.Schema({
  time: {
    type: String,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
  },
  type: {
    type: String,
    enum: ['flight', 'hotel', 'sightseeing', 'meal', 'transport', 'other'],
    default: 'other',
  },
  location: {
    type: String,
  },
});

const daySchema = new mongoose.Schema({
  dayNumber: {
    type: Number,
    required: true,
  },
  date: {
    type: Date,
  },
  activities: [activitySchema],
});

const bookingSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['flight', 'hotel', 'transport', 'other'],
    default: 'other',
  },
  summary: {
    type: String,
    required: true,
  },
  details: {
    type: String,
  },
});

const itinerarySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      default: 'My Itinerary',
    },
    destination: {
      type: String,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    bookings: [bookingSchema],
    schedule: [daySchema],
    packingList: [
      {
        type: String,
      },
    ],
    shareId: {
      type: String,
      unique: true,
      index: true,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save middleware to generate a unique share ID if not present
itinerarySchema.pre('save', function (next) {
  if (!this.shareId) {
    this.shareId = crypto.randomBytes(8).toString('hex'); // 16-character unique string
  }
  next();
});

const Itinerary = mongoose.model('Itinerary', itinerarySchema);
export default Itinerary;
