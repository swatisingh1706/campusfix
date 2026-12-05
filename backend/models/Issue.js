
const mongoose = require("mongoose");
const referenceIdPlugin = require("../utils/referenceId.cjs");

const issueSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: ["Infrastructure", "Electrical", "Cleanliness", "Network", "Other"]
  },
  status: {
    type: String,
    enum: ["Pending", "In Progress", "Resolved"],
    default: "Pending"
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  }
}, { timestamps: true });

// Generate a unique reference ID for every new issue
issueSchema.plugin(referenceIdPlugin);

module.exports = mongoose.model("Issue", issueSchema);
