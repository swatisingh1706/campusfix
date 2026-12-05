const express = require("express");
const Issue = require("../models/Issue");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

// Student: Report a new issue
router.post("/", protect, async (req, res) => {
  try {
    const { title, description, category } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const issue = await Issue.create({
      title,
      description,
      category,
      reportedBy: req.user.id
    });

    res.status(201).json(issue);
  } catch (error) {
    res.status(500).json({ message: "Could not report issue" });
  }
});

// Student: View own issues | Admin: View all issues
router.get("/", protect, async (req, res) => {
  try {
    const filter = req.user.role === "admin"
      ? {}
      : { reportedBy: req.user.id };

    const issues = await Issue.find(filter)
      .populate("reportedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(issues);
  } catch (error) {
    res.status(500).json({ message: "Could not fetch issues" });
  }
});

// Admin: Update issue status
router.patch("/:id/status", protect, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ["Pending", "In Progress", "Resolved"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const issue = await Issue.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!issue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    res.json(issue);
  } catch (error) {
    res.status(500).json({ message: "Could not update issue" });
  }
});

// Admin: Delete an issue
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    const issue = await Issue.findByIdAndDelete(req.params.id);

    if (!issue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    res.json({ message: "Issue deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Could not delete issue" });
  }
});

module.exports = router;