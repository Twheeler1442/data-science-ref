# Data Field Guide

[![Open Full Guide](assets/open-full-guide.svg)](https://twheeler1442.github.io/data-science-ref/)

Two delivery vans each have 30 miles to cover. One driver has 5 stops and the other has 15. Would you give them the same arrival time?

Data Field Guide teaches you to turn questions like this into calculations you can check. Read a row, decide which facts matter, and see how a different choice changes the answer. The guide runs in your browser, with **36 interactive labs**, **10 simulated datasets** and **101 lessons** in SQL, Python, Excel, statistics and machine learning.

[Choose a question](https://twheeler1442.github.io/data-science-ref/#start) · [Bring a spreadsheet](https://twheeler1442.github.io/data-science-ref/#build) · [Find a lab](LABS.md) · [Browse the reference](https://twheeler1442.github.io/data-science-ref/#learn)

## Follow one delivery through a neural network

1. Open [Start with a question](https://twheeler1442.github.io/data-science-ref/#start). Choose **Delivery routes**, **Predict a yes or no outcome** and **Neural network**. Select **Walk me through it**.
2. Find `late` in the sample row. A 1 means the route took over two hours. The dispatcher needs an estimate before the van leaves, so the model can use planned miles and stops. The actual trip time would give away the answer.
3. Select **+ Add variable**, choose **Divide**, then **Add miles_per_stop to this lab**. The first van averages 30 ÷ 5 = 6 miles per stop. The second averages 30 ÷ 15 = 2. The lab repeats that calculation for every route.
4. Choose **Next** to see how the model puts distances and counts on a comparable scale. Try **2 × 4** for two hidden layers with four neurons each. Pick a neuron and follow the number it sends to the next layer.
5. Select **Train one epoch** to let the network learn from each training row once. In **Try my numbers**, enter 30 miles and 5 stops. Select **Use my numbers**, then repeat with 15 stops. Which prediction changed, and by how much?

The extra column might help, or the model might already get everything it needs from miles and stops. The [dataset builder](https://twheeler1442.github.io/data-science-ref/#build) lets you compare the same validation rows with and without a calculated input in **Evidence**.

## Choose a starting point

| What you want to figure out | Where to begin |
|---|---|
| Why did my total double after a join? | [Join visualizer](https://twheeler1442.github.io/data-science-ref/#lab-joins) lets you add a second ticket to a customer and see where the bill appears twice. |
| Is an unusual value far from the average? | [Variance and z-scores](https://twheeler1442.github.io/data-science-ref/#lab-variance) shows how one row contributes to the spread of a whole column. |
| Did a promotion affect sales? | [Welch’s t-test](https://twheeler1442.github.io/data-science-ref/#lab-welch) compares the average in two groups. Move the decision cutoff and check whether the p-value moves too. |
| How does a raw number become an input? | [Normalization](https://twheeler1442.github.io/data-science-ref/#scale) works through the minimum, maximum, mean and standard deviation behind a single value. |
| Which model deserves another look? | [Model comparison](https://twheeler1442.github.io/data-science-ref/#lab-validation) gives four candidates the same practice rows and rotates which rows they have to predict. |
| Can I explain a decision to someone else? | [Case studies](https://twheeler1442.github.io/data-science-ref/#cases) put you in charge of decisions such as how to prioritize 300 customer calls. |

[![The two groups in the Welch lab and the shaded tails used to read the p-value](screenshots/desktop-welch.webp)](https://twheeler1442.github.io/data-science-ref/#lab-welch)

## Try your own spreadsheet

Open [From dataset to model](https://twheeler1442.github.io/data-science-ref/#build). Select **Open CSV** or expand **Type or paste rows from Excel, Sheets or CSV**. Include column names in the first row. You can also select **Fill with example rows** and edit a few cells before you import them.

In **Question**, choose the column that holds the answer. In **Inputs**, imported columns start switched off. Give each column a role based on what you would know at prediction time.

| If a column contains… | Choose… | What the model receives |
|---|---|---|
| A measurement such as hours studied | **Known · use number** | A number for each student |
| A label such as morning or evening class | **Known · use category** | A separate yes or no input for each class time seen during training |
| A date used to calculate elapsed days | **Known · formula only** | The result you create in **Formulas** |
| An ID or a result recorded afterward | **Identifier** or **Recorded too late** | No input from that column |

Use a de-identified sample with at least four labeled rows, up to 3,000 rows, 60 columns and 1 MB. A handful of rows is enough to check your arithmetic. You need more examples to judge whether a model will work on new data. Imported rows stay in the current tab and clear on reload.

## Keep practicing

- [Lessons](https://twheeler1442.github.io/data-science-ref/#lessons) break a topic into short questions. Try predicting the next result before revealing it.
- [SQL workbench](https://twheeler1442.github.io/data-science-ref/#workbench-sql) checks query results against sample tables. The [Python workbench](https://twheeler1442.github.io/data-science-ref/#workbench-python) lets you tackle similar problems with pandas.
- [Practice](https://twheeler1442.github.io/data-science-ref/#practice) brings missed questions back for review. [Interview prep](https://twheeler1442.github.io/data-science-ref/#interview) gives you follow-up questions and space to draft your own stories.

For a different problem each time you visit, use the [lab directory](LABS.md). To run the site locally, check the calculations or contribute a lesson, see the [development guide](DEVELOPMENT.md).

## License

The guide’s code and content use the [MIT license](LICENSE). The bundled SQLite engine comes from [sql.js](https://github.com/sql-js/sql.js) under its own MIT license.
