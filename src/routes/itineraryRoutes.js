import express from 'express';
import {
  generateItinerary,
  getItineraries,
  getItineraryById,
  updateItinerary,
  deleteItinerary,
  toggleShareItinerary,
  getPublicItinerary,
} from '../controllers/itineraryController.js';
import { protect } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

// Public route for viewing shared itineraries
router.get('/public/:shareId', getPublicItinerary);

// Protected routes (require JWT)
router.use(protect);

router.post('/generate', upload.array('files', 10), generateItinerary);
router.get('/', getItineraries);
router.get('/:id', getItineraryById);
router.put('/:id', updateItinerary);
router.delete('/:id', deleteItinerary);
router.patch('/:id/share', toggleShareItinerary);

export default router;
