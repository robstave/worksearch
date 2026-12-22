UPDATE "Application"
SET
  "jobDescriptionMd" = "otherNotesMd",
  "otherNotesMd" = ''
WHERE length(trim("jobDescriptionMd")) = 0
  AND length(trim("otherNotesMd")) > 0;
