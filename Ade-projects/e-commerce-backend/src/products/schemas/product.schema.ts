import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types, Document } from 'mongoose';

import { Brand } from '../../brands/schemas/brand.schema';
import { Category } from '../../categories/schemas/category.schema';

@Schema({
  timestamps: true,
})
export class Product extends Document {
  @Prop({
    required: true,
    trim: true,
  })
  name!: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  slug!: string;

  @Prop({
    required: true,
    trim: true,
  })
  description!: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  category!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Brand.name,
    required: true,
  })
  brand!: Types.ObjectId;
  @Prop({
    required: true,
  })
  price!: number;

  @Prop({
    default: 0,
    min: 0,
  })
  discountPrice!: number;

  @Prop({
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  })
  sku!: string;

  @Prop({
    type: [String],
    default: [],
  })
  images?: string[];

  @Prop({
    default: true,
  })
  isActive!: boolean;

  @Prop({
    default: false,
  })
  featured!: boolean;

  // Part of the Black Friday deals. Needs an original price and at most 75% off.
  @Prop({ default: false })
  blackFriday!: boolean;

  // Units sold in paid orders. Drives the best sellers list.
  @Prop({ default: 0, min: 0 })
  soldCount!: number;

  @Prop({ default: 0, min: 0, max: 5 })
  ratingAverage!: number;

  @Prop({ default: 0, min: 0 })
  ratingCount!: number;

  // Reviews rated 4 or 5 stars. More than 65% of ratings positive earns the "Excellent" label.
  @Prop({ default: 0, min: 0 })
  ratingPositive!: number;

  // The price shown crossed out ("was" price). Zero means none. Must be higher than price.
  @Prop({ default: 0, min: 0 })
  comparePrice!: number;

  // The manager who added the product. Only returned to staff.
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', select: false })
  createdBy?: Types.ObjectId;

  // Set when a manager, admin or superadmin deletes the product. Only the superadmin can restore it.
  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', select: false })
  deletedBy?: Types.ObjectId;

  // When the manager's countdown ends. Null or past means no active countdown.
  @Prop({ type: Date, default: null })
  dealEndsAt?: Date | null;

  // Coarse colour layout of the first photo, used by visual search.
  @Prop({ type: [Number], default: undefined, select: false })
  visualSignature?: number[];
}

export const ProductSchema = SchemaFactory.createForClass(Product);
