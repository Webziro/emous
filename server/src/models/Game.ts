import mongoose, { Schema, Document } from 'mongoose';
import { GameMode } from '../../../shared';

export interface IGamePlayerResult {
  deviceId: string;
  handle: string;
  ipHash: string;
  score: number;
  totalTimeMs: number;
  startedAt: Date;
  submittedAt?: Date;
  answers?: number[];
}

export interface IGameMatch extends Document {
  inviteCode: string;
  mode: GameMode;
  topic: string;
  questionIds: string[];
  status: 'waiting' | 'in_progress' | 'completed';
  players: IGamePlayerResult[];
  winnerDeviceId?: string;
  winnerHandle?: string;
  winningCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GamePlayerResultSchema = new Schema<IGamePlayerResult>(
  {
    deviceId: { type: String, required: true },
    handle: { type: String, required: true },
    ipHash: { type: String, required: true },
    score: { type: Number, default: 0 },
    totalTimeMs: { type: Number, default: 50000 },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date },
    answers: [{ type: Number }],
  },
  { _id: false }
);

const GameMatchSchema = new Schema<IGameMatch>(
  {
    inviteCode: { type: String, required: true, unique: true, index: true },
    mode: { type: String, enum: ['vs_system', 'vs_player'], required: true },
    topic: { type: String, required: true },
    questionIds: [{ type: String, required: true }],
    status: {
      type: String,
      enum: ['waiting', 'in_progress', 'completed'],
      default: 'waiting',
      index: true,
    },
    players: [GamePlayerResultSchema],
    winnerDeviceId: { type: String },
    winnerHandle: { type: String },
    winningCode: { type: String },
  },
  { timestamps: true }
);

export const GameMatchModel =
  mongoose.models.GameMatch ||
  mongoose.model<IGameMatch>('GameMatch', GameMatchSchema);

export interface IGameAttempt extends Document {
  dateKey: string; // YYYY-MM-DD WAT
  ipHash: string;
  deviceId: string;
  matchId: string;
  mode: GameMode;
  topic: string;
  handle: string;
  score: number;
  totalQuestions: number;
  totalTimeMs: number;
  wonPrize: boolean;
  createdAt: Date;
}

const GameAttemptSchema = new Schema<IGameAttempt>(
  {
    dateKey: { type: String, required: true, index: true },
    ipHash: { type: String, required: true, index: true },
    deviceId: { type: String, required: true, index: true },
    matchId: { type: String, required: true },
    mode: { type: String, enum: ['vs_system', 'vs_player'], required: true },
    topic: { type: String, required: true },
    handle: { type: String, required: true },
    score: { type: Number, default: 0 },
    totalQuestions: { type: Number, default: 5 },
    totalTimeMs: { type: Number, default: 50000 },
    wonPrize: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const GameAttemptModel =
  mongoose.models.GameAttempt ||
  mongoose.model<IGameAttempt>('GameAttempt', GameAttemptSchema);

export interface IGameWinner extends Document {
  winningCode: string;
  matchId: string;
  handle: string;
  mode: GameMode;
  topic: string;
  score: number;
  totalQuestions: number;
  totalTimeMs: number;
  rewardNaira: number;
  ipHash: string;
  deviceId: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  contactPhone?: string;
  status: 'pending' | 'paid' | 'rejected';
  paidAt?: Date;
  createdAt: Date;
}

const GameWinnerSchema = new Schema<IGameWinner>(
  {
    winningCode: { type: String, required: true, unique: true, index: true },
    matchId: { type: String, required: true },
    handle: { type: String, required: true },
    mode: { type: String, enum: ['vs_system', 'vs_player'], required: true },
    topic: { type: String, required: true },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    totalTimeMs: { type: Number, required: true },
    rewardNaira: { type: Number, default: 1000 },
    ipHash: { type: String, required: true },
    deviceId: { type: String, required: true },
    bankName: { type: String },
    accountNumber: { type: String },
    accountName: { type: String },
    contactPhone: { type: String },
    status: {
      type: String,
      enum: ['pending', 'paid', 'rejected'],
      default: 'pending',
      index: true,
    },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const GameWinnerModel =
  mongoose.models.GameWinner ||
  mongoose.model<IGameWinner>('GameWinner', GameWinnerSchema);
