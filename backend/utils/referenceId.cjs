
const COUNTERS = "referencecounters";

async function nextSequence(db, key) {
  const increment = () =>
    db.collection(COUNTERS).findOneAndUpdate(
      { _id: key },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );

  let result;

  try {
    result = await increment();
  } catch (error) {
    if (error.code !== 11000) throw error;
    result = await increment();
  }

  return (result.value || result).seq;
}

module.exports = function referenceIdPlugin(schema) {
  schema.add({
    referenceId: {
      type: String,
      immutable: true
    }
  });

  schema.index({ referenceId: 1 }, { unique: true, sparse: true });

  schema.pre("save", async function () {
    if (!this.isNew) return;

    const year = new Date().getFullYear();
    const seq = await nextSequence(
      this.constructor.db,
      `issue-${year}`
    );

    this.referenceId = `CF-${year}-${String(seq).padStart(4, "0")}`;
  });
};
