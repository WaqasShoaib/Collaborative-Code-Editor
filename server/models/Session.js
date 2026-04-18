import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  roomId: {
    type: String,
    unique: true,
    required: true,
    index: true,
  },
  content: {
    type: String,
    default: '',
  },
  language: {
    type: String,
    default: 'javascript',
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Session', sessionSchema);
