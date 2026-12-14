# Operasi Pengawas — Rekod Demerit SMSTJ

The website saves demerit records to Google Sheets and reads student name/class suggestions and prefect recorder suggestions from your existing student spreadsheet. It does not use Google Drive. **EKSPORT DATA** downloads a PDF of all records, with the SMSTJ logo, using the browser's PDF library.

## Google Sheets layout

Use your existing student recommendation workbook—there is no need to create another one. The supplied file has tabs `Tingkatan 2`, `Tingkatan 3`, `Tingkatan 4`, `Tingkatan 5`, and `Pengawas`. Its `NAMA MURID`/`KELAS` and `NAMA` headings match the Apps Script reader. I did not find a `Tingkatan 1` tab; add one if Form 1 names should be suggested too. The website scans the form tabs for student names and classes and reads `Pengawas` for recorder suggestions.

Because the supplied file is an `.xlsx`, import or open it in Google Sheets and save/convert it as a native Google spreadsheet before using Apps Script. Use the ID from the converted Google Sheets URL. The website itself still makes no Drive API calls.

1. Records spreadsheet: Apps Script creates the tab `Rekod Demerit` with columns `ID`, `Tarikh Kejadian`, `Nama Murid`, `Kelas`, `Kategori`, `Mata Ditolak`, `Butiran Kejadian`, `Masa Direkod`, `Direkod Oleh`.
2. Existing student spreadsheet: each form tab must include a header row (within its first 10 rows) containing a name column (`NAMA MURID`, `NAMA`, `NAMA PELAJAR`, or `NAMA PENUH`) and a class column (`KELAS`, `NAMA KELAS`, `KELAS MURID`, or `CLASS`). The prefect tab's name should contain `PENGAWAS` or `PREFECT`; its name column should be headed `NAMA PENGAWAS`, `NAMA PREFECT`, `NAMA MURID`, `NAMA PELAJAR`, `NAMA PENUH`, or `NAMA`.

If using a custom records tab name, set the optional Script Property `DEMERIT_SHEET_NAME`. The student list can be in the same spreadsheet as the records if desired; in that case set both spreadsheet ID properties to the same ID.

## Apps Script

1. Create a standalone project at [script.google.com](https://script.google.com).
2. Replace `Code.gs` with `google-apps-script/Code.gs` from this package.
3. In **Project Settings → Script Properties**, add:

   | Property | Value |
   |---|---|
   | `DEMERIT_SPREADSHEET_ID` | The records spreadsheet ID |
   | `STUDENT_LIST_SPREADSHEET_ID` | ID of your existing student recommendation spreadsheet |
   | `DEMERIT_SHARED_TOKEN` | A random secret generated in step 4 |
   | `DEMERIT_SHEET_NAME` | Optional; defaults to `Rekod Demerit` |
   | `STUDENT_LIST_SHEET_NAME` | Optional; leave unset to scan all student tabs |

   A spreadsheet ID is the text between `/d/` and `/edit` in its URL.
4. Select `generateDemeritToken` in the function selector, click **Run**, and copy the token from the execution log. Save it as `DEMERIT_SHARED_TOKEN` in Script Properties.
5. Select and run `authorizeDemeritSheets`; approve the requested Google Sheets access. It does not request or use Drive access.
6. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and access to **Anyone** if your school account permits it. Deploy and copy the URL ending in `/exec`.

## GitHub and Netlify

1. Upload the **contents of this folder** to the root of a GitHub repository. Keep `index.html`, `app.js`, `styles.css`, `logo-smstj.png`, and `netlify.toml` at the repository root. Keep the `netlify/` and `google-apps-script/` folders there too. Do not upload the ZIP itself or nest the files in another folder.
2. Import the repository into Netlify.
3. In Netlify **Project configuration → Environment variables**, set:

   | Variable | Value |
   |---|---|
   | `DEMERIT_APPS_SCRIPT_URL` | The Apps Script `/exec` URL |
   | `DEMERIT_SHARED_TOKEN` | The same token as Script Properties |

4. Redeploy the site after adding the variables. The provided `netlify.toml` configures the build and Functions directory. Leave the base directory blank and don't override these settings.

## Use

- The form suggests student and prefect names from their tabs. Selecting a listed student fills in their class; a listed student and recorder must be selected to save.
- The recorder name is saved in Sheets and shown in the website's history and exported PDF.
- Name and search text are automatically capitalized. **Butiran Kejadian** keeps the user's original capitalization.
- The three categories deduct 3, 10, and 30 points from the summary total.
- **EKSPORT DATA** downloads all records as a logo-branded PDF. It requires an internet connection to load the PDF library the first time.
- This website has no login. Anyone who can reach the deployed site can create and delete records. Keep the site link within the intended staff group, or add access control before wider use.
