UPDATE "Application"
SET
  "otherNotesMd" = "jobDescriptionMd",
  "jobDescriptionMd" = ''
WHERE length(trim("jobDescriptionMd")) > 0
  AND length(trim("otherNotesMd")) = 0;
