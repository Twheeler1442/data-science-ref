# Lab directory

Pick a question to investigate. Each link opens the experiment itself. Make a prediction before changing a setting, then explain the result using a number from the screen.

The first 22 labs share a choice of ten simulated datasets. On a phone, open **Data** to change the sample or **Edit** to change a setting. **Full walkthrough** takes you to the detailed calculations. The last 14 simulations have their own small tables, grids or plots.

Looking for a place to enter your own data? [Open the dataset builder](https://twheeler1442.github.io/data-science-ref/#build) to paste spreadsheet cells or import a CSV.

## Model map

[Explore 79 methods across 17 branches](https://twheeler1442.github.io/data-science-ref/#model-map). Each method has a worked question and a reference link. Selected methods also link to a related lab, lesson or visual experiment.

## Visual ML

[Filter the six experiments by difficulty](https://twheeler1442.github.io/data-science-ref/#visual) or open a specific question below. These are separate from the 36 labs.

- [Regression](https://twheeler1442.github.io/data-science-ref/#visual-influence) · How does one delivery influence the entire line?
- [Optimization](https://twheeler1442.github.io/data-science-ref/#visual-optimizers) · When does a step overshoot the target?
- [Classification](https://twheeler1442.github.io/data-science-ref/#visual-cost) · What does a missed cancellation cost?
- [K-means](https://twheeler1442.github.io/data-science-ref/#visual-seeds) · Can two initializations converge differently?
- [PCA](https://twheeler1442.github.io/data-science-ref/#visual-projection) · What gets lost when a row becomes one number?
- [Attention](https://twheeler1442.github.io/data-science-ref/#visual-attention) · How does a query change the mixture of values?

## Statistics

- [Variance and z-scores](https://twheeler1442.github.io/data-science-ref/#lab-variance) — Try exam scores. Add four standard deviations to one score and see what happens to the mean and spread. Treat the altered score as a mathematical experiment.
- [Correlation and a fitted line](https://twheeler1442.github.io/data-science-ref/#lab-association) — In Home listings, put floor area on the horizontal axis and price on the vertical axis. Compare the slope for all listings with the slope in one area.
- [Sampling and standard error](https://twheeler1442.github.io/data-science-ref/#lab-sampling) — Hold the number of repeats steady. Increase the sample size from 25 to 100 and check how close the standard error comes to half its earlier value.
- [Welch’s t-test](https://twheeler1442.github.io/data-science-ref/#lab-welch) — Use Coffee shop sales and today’s sales. With no extra shift, compare 5% and 10% cutoffs. Identify the number the decision rule leaves unchanged.
- [Bootstrap intervals](https://twheeler1442.github.io/data-science-ref/#lab-bootstrap-ci) — Compare 90% and 99% intervals for the median home price. Which endpoints move when you ask for more coverage?
- [Permutation tests](https://twheeler1442.github.io/data-science-ref/#lab-permutation) — For Factory equipment, compare downtime across inspection groups. Run 100 shuffles, then 2,000. Check which gap stays fixed while the estimated p-value changes.
- [A/B event rates](https://twheeler1442.github.io/data-science-ref/#lab-rates) — In Students and exams, count passing as success. Reverse the definition to failing. What changes sign, and what happens to the two-sided p-value?
- [Power and sample size](https://twheeler1442.github.io/data-science-ref/#lab-power) — Keep the group sizes fixed. Lower the effect from half a standard deviation to a quarter, then find the new sample requirement.
- [One-way ANOVA](https://twheeler1442.github.io/data-science-ref/#lab-anova) — Compare qualifying lap times across dry, damp and wet conditions. Switch to the random garage number and compare the two F statistics.

## SQL with checked queries

- [Filtering and sorting](https://twheeler1442.github.io/data-science-ref/#lab-sql-filter) — For Hockey matchups, rank game rows by goals. Verify that equal scores appear in ascending ID order.
- [Group summaries](https://twheeler1442.github.io/data-science-ref/#lab-sql-summary) — Group campaigns by channel, then by assignment. Add up the counts before applying HAVING and confirm both summaries cover the original table.
- [Checking joins](https://twheeler1442.github.io/data-science-ref/#lab-sql-join-audit) — On a left join, compare `COUNT(*)` with `COUNT(e.id)` for an observation with no events. Explain why the answers differ by one.
- [Ranks within groups](https://twheeler1442.github.io/data-science-ref/#lab-sql-rank) — Use Delivery routes and select one row per segment. Change the limit to three. Confirm that the original winners still hold first place.
- [An input from event history](https://twheeler1442.github.io/data-science-ref/#lab-sql-features) — Complete all three checks. Open linear regression on the same sample and find `prior_avg`. Consider how you would distinguish no history from a true average of zero.

## Machine learning with tables

- [Linear and ridge regression](https://twheeler1442.github.io/data-science-ref/#lab-ridge) — Predict a home’s sale price with floor area and bedrooms. Switch the penalty from off to 0.1 and compare both coefficients and the test error.
- [Logistic regression](https://twheeler1442.github.io/data-science-ref/#lab-logistic-fit) — In Online shoppers, try cutoffs of 0.25 and 0.75. Identify a shopper whose predicted class switches even though the estimated chance stays put.
- [Trees and random forests](https://twheeler1442.github.io/data-science-ref/#lab-forest) — Use a single shallow tree to estimate a route’s duration. Switch to a forest of 30 trees and compare that row’s prediction with the first tree’s answer.
- [Nearest neighbors and scaling](https://twheeler1442.github.io/data-science-ref/#lab-neighbors) — With seven neighbors, compare the closest IDs before and after standardizing. How many of the same examples still contribute?
- [Clustering a table](https://twheeler1442.github.io/data-science-ref/#lab-segments) — Group coffee shops by receipts and sales. Add planned hours and ask whether your original descriptions of the groups still fit.
- [Cross-validation](https://twheeler1442.github.io/data-science-ref/#lab-validation) — Run three folds and then five with the same seed. Look for a change in the ranking and compare the size of the gap between the best two models.

## Neural networks with tables

- [One neuron](https://twheeler1442.github.io/data-science-ref/#lab-neuron-step) — Apply a single update. Switch rows without resetting the weights. Which part of the first example carries over into the second prediction?
- [A network with hidden layers](https://twheeler1442.github.io/data-science-ref/#lab-network-builder) — Use Marketing campaigns. Divide clicks by impressions, choose two hidden layers and trace the click rate into a neuron. After a training pass, check the same connection again.

## Quick SQL and spreadsheet simulations

- [SQL execution order](https://twheeler1442.github.io/data-science-ref/#lab-exec-order) — Place WHERE and HAVING on opposite sides of GROUP BY. Which one could discard a group with fewer than five orders?
- [Join visualizer](https://twheeler1442.github.io/data-science-ref/#lab-joins) — Add a ticket to a customer who already has one. Compare the sum after a left join with the original revenue total. Try a semi join to ask only who has tickets.
- [NULL logic](https://twheeler1442.github.io/data-science-ref/#lab-null-logic) — Compare the average of 10, NULL, 20 with the average of 10, 0, 20. Check which count SQL uses in each calculation.
- [Window functions](https://twheeler1442.github.io/data-science-ref/#lab-windows) — Give two entries the same date. Inspect the running totals under ROWS and RANGE to see which total includes all entries on that date.
- [Excel references](https://twheeler1442.github.io/data-science-ref/#lab-excel-refs) — Choose the times table. Predict how `=$A2*B$1` changes one cell down and one cell right. Check the filled cell against your answer.
- [XLOOKUP match modes](https://twheeler1442.github.io/data-science-ref/#lab-lookup-tiers) — Set the sale to 7,400. Compare the next smaller and next larger matches. Which rule would award Platinum before the shopper spent 10,000?

## Visual model experiments

- [Overfitting](https://twheeler1442.github.io/data-science-ref/#lab-overfit) — Add noise, try a high degree and turn up the ridge penalty. Look for a smoother curve and check whether test error improves.
- [Gradient descent](https://twheeler1442.github.io/data-science-ref/#lab-gradient-descent) — Start with momentum off. Compare step sizes of 0.02 and 0.1 from the same location. Look for the first step that increases the loss.
- [Thresholds and ROC](https://twheeler1442.github.io/data-science-ref/#lab-threshold) — Set the event rate to 2%. Count how many customers leave, then compare the value of contacting people at two different call costs.
- [Moving cluster centers](https://twheeler1442.github.io/data-science-ref/#lab-kmeans) — Add an isolated point far from the others. Step through another assignment and update. Which center moves most?
- [Tree splits](https://twheeler1442.github.io/data-science-ref/#lab-decision-tree) — Grow a deep tree and allow leaves of one observation. Raise the minimum to 20. Which small regions disappear?
- [A neighborhood vote](https://twheeler1442.github.io/data-science-ref/#lab-knn) — Keep the location fixed and compare 1, 15 and 75 voters. Look for a part of the boundary that stops following individual dots.
- [Gradient boosting](https://twheeler1442.github.io/data-science-ref/#lab-boosting) — Compare the stage with the lowest validation error against the full set of 300 trees. Did the extra trees help on unseen examples?
- [Two moons](https://twheeler1442.github.io/data-science-ref/#lab-neural-net) — Keep one hidden layer and compare one neuron with eight. Train for the same number of epochs and inspect the space between the two arcs.

## Choose a practice table

All ten tables are fictional. Each row records one example. For a prediction task, you can estimate an amount or the chance that an event will happen. In the group comparisons, `variant` records random assignment and `segment` identifies an observed group. They answer different questions.

| Dataset | One row | Amount to predict | Event coded as 1 |
|---|---|---|---|
| Fiber customers | Account | Revenue next quarter | Cancels within 90 days |
| Online shoppers | Shopper | Spending over the next 30 days | Places an order |
| Hockey matchups | Team in one game | Goals scored | Wins the game |
| Home listings | Property listing | Sale price in thousands of dollars | Sells within 30 days |
| Students and exams | Student | Exam score out of 100 | Scores at least 70 |
| Marketing campaigns | Campaign | Orders next week | Reaches 20 orders |
| Delivery routes | Route | Travel time in minutes | Takes over two hours |
| Factory equipment | Machine | Idle minutes next shift | Loses at least 25 minutes |
| Coffee shop sales | Shop | Today’s sales in dollars | Takes in at least $1,000 |
| Race car qualifying | Qualifying run | Lap time in seconds | Finishes in under 92 seconds |

To rerun an experiment, keep the dataset, row count and seed together. The seed is the number that lets the generator recreate the same rows. **Resample** generates a different sample and clears fitted results. A variable you calculate within a lab stays there. The SQL history exercise is the exception. Its verified result travels to compatible models on the same sample.

[Project overview](README.md) · [Choose by question](https://twheeler1442.github.io/data-science-ref/#start) · [All lab cards](https://twheeler1442.github.io/data-science-ref/#labs)
