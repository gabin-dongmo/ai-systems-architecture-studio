# Regions, responsibility and a spending alarm

## What you really rent

Your design from Part 1 is a page of boxes. Now each box needs a real machine behind it, and you are going to rent it.

Renting servers is old. Three things make the cloud different, and each one changes how you design:

1. **Everything is an API call.** You can create a database from your code, and delete it again in the afternoon.
2. **You pay for what you use.** Thirty copies for two hours cost about as much as one copy for sixty. This is what makes Encore's sales affordable.
3. **The provider runs more or less of it for you.** You choose how much, and you pay for that choice in money or in work.

The third point will return in every lesson of this part.

This lesson has a thinking half and a doing half. The first half needs no account. Read it, do the exercise, and open your account when you are ready to continue with Part 2 during the following weeks.

## Three sizes of place

You met availability zones in lesson 1.3. They sit in the middle of three sizes:

- A **region** is a part of the world, such as Ireland or Ohio. AWS had 40 of them on 2 January 2027. Regions are built to be independent of each other.
- An **availability zone** is one or more data centers with their own power and network. Every AWS region has at least three. They are many kilometers apart, and all within 100 kilometers of each other. That is far enough to fail separately and close enough for a database to copy each change to another zone before it answers.
- An **edge location** is a small site close to visitors. There are hundreds. The CDN from lesson 1.1 keeps its copies there.

For every service you use, ask **which of these it lives in**, because that tells you what can take it away:

- *In one zone:* a virtual machine, or a single database server. You have to arrange the copies.
- *In one region:* file storage in S3, or a load balancer spread over zones. The provider arranges the copies.
- *Worldwide:* user permissions, domain names and the CDN.

Azure uses the same words, region and availability zone. Not every Azure region has zones, so check.

## Choose a region by ruling out

People often choose a region because a tutorial did. Moving later is expensive, because the data is heavy and everything else has to stay near it. So decide on purpose, and in this order:

1. **Promises and law.** Where may this data be stored? Ask the owners and their lawyer, not a blog. A "no" here ends the discussion, whatever the price.
2. **Services.** Does the region offer everything that your design needs? New services arrive in large regions first.
3. **Distance.** How many of your visitors are close enough? You know from lesson 1.1 that they pay for it on every round trip.
4. **Price.** The same server can cost noticeably more in one region than in another. Compare what is left.

The order is the lesson. The first two are yes or no. The third has a limit that you set. Only then does money decide, among regions that would all work.

Build this in the first exercise. The four regions in it are practice data:

```sh
node labs/2.1/check.mjs
```

Open `labs/2.1/exercise.mjs` and fill in the three functions until all nine checks pass.

## Who does what

Suppose Encore's database is copied by a stranger. Was it the cloud provider's fault?

The answer depends on what you rented. AWS calls this the **shared responsibility model**. The provider is responsible for the security **of** the cloud: buildings, machines, networks and the software that runs the service. You are responsible for security **in** the cloud: your data, your code, your settings and who has access.

The border moves. On a virtual machine, you look after the operating system and everything above it. For a managed database, the provider runs the operating system, and you choose the settings and the time for updates. For file storage, little is left except your data and who may read it.

Decide who is responsible for each item in the experiment. Two things are always yours: **your data, and the list of people who can reach it.** No service takes those over, at any price.

## Three ways to get a surprising bill

The cloud charges by the meter, and a meter runs while you sleep. Most unpleasant bills have one of three causes:

- **Something was left on.** A database from a tutorial, forgotten in May, is still running in August.
- **Something runs in a circle.** A function saves a file, and the new file starts the function again.
- **Somebody else is using your account.** A secret key was pushed to a public repository. Programs search for them constantly.

You have three kinds of protection, and it is important to know which one you hold:

1. An **alarm** tells you. AWS Budgets sends an email when you pass an amount. Its figures are updated up to three times a day, so they can be half a day old. It stops nothing.
2. A **limit** stops things. Accounts created through the new AWS sign-up can set a monthly **spend limit**, from $20, once they are on the paid plan. When it is reached, AWS pauses the whole project. If you do nothing for 90 days, the data is deleted.
3. A **cleanup** removes the cause. Every cloud lab in this course ends with a command that deletes what it created.

For learning, use all three. For Encore, think before you answer: would you set a limit that pauses the shop during its biggest sale? A limit is an availability decision. Lesson 1.3 is why you can see that.

## Open the account

AWS changed its sign-up in autumn 2026. These steps were checked on 2 January 2027. If a screen looks different, follow the AWS pages in the sources.

**Know what starts.** The free plan lasts six months, or until the credits are used up. You receive $100 in credits, and up to $100 more for trying things. Creating a budget is one of them, and it is worth $20. The course needs a few hours per week, so six months are enough if you start when you can continue.

1. Open the **Sign up for AWS** page and use the new sign-up. You can enter your email or use a login such as GitHub or Google. AWS may ask for a payment card to check who you are. It says that it does not charge you before you upgrade to the paid plan.
2. AWS creates a **project** for you. Inside it is one AWS account, in one region that AWS selects from your country. For the United States and Canada that is Ohio, `us-east-2`. You cannot change it unless you activate AWS's advanced features, and that step is permanent and removes the spend limit. Ohio is fine for learning.
3. Protect your login with a **second factor** at once. If you signed up with GitHub, Google or a similar login, turn it on there. Otherwise, open AWS Settings, then **Manage security and sign-in**. Register two devices, because AWS says it cannot recover the account if you lose all of them.
4. Install the **AWS CLI**, the command line tool. You need version 2.32 or newer.
5. Sign in from your terminal, then check what AWS knows about you:

```sh
aws login
node labs/2.1/cloud.mjs look
```

`aws login` opens your browser and gives your terminal credentials that expire. **Never create a permanent access key for yourself.** It is a password in a text file, and it causes the third surprise above.

Compare the region that `look` prints with the one in AWS Settings, under **Projects**. If they differ, correct yours with `aws configure set region`, followed by the code.

**If you already have an AWS account**, you can use it. Older accounts have a **root user**, which may do anything and cannot be restricted. Give it a second factor, do not use it for daily work, and create an administrator for that. That administrator needs the AWS policy `SignInLocalDevelopmentAccess` before `aws login` works. These accounts have no spend limit, so the alarm matters more.

## Set the alarm, then store something

Create the alarm before anything that costs money. Use your own address:

```sh
node labs/2.1/cloud.mjs alarm you@example.org
```

It writes to you when a month's usage passes $1, $5 and $10. The program prints the AWS command it runs, so you can see what is happening. One line in it deserves attention: `IncludeCredit: false`. Without it, free credits would be subtracted first, and the alarm would stay silent until they were gone.

Now put the first piece of Encore in the cloud, a small text file in S3:

```sh
node labs/2.1/cloud.mjs store
```

It should end with something that looks like a failure: a stranger asks for the file and receives `403`. That is the result you want. **New storage is private until you decide otherwise.** Many famous data leaks were storage that somebody had opened to the public.

You have created one bucket. It survives the loss of a whole zone, and you never saw a server. Compare that with lesson 1.3, where you wrote the health checks yourself.

## Clean up

Delete it again:

```sh
node labs/2.1/cloud.mjs clean
```

The file and the bucket are gone. The alarm stays, because it is free and you will want it.

Make this a habit: **when you create something, know the command that deletes it.** In lesson 2.5 you will describe everything in one file, and delete all of it with one command.

Tomorrow, look at the billing page. Seeing almost nothing there is part of the exercise, because now you know where to look.

## Write the decision down

```text
Title:         Region and cost protection for Encore
Context:       97% of visitors are in Germany, France and the UK.
               The owners promised to keep customer data in the EU
Options:       Frankfurt / Ireland / Stockholm / Ohio
Decision:      Ireland, in three zones. One region only.
               Alarms at 50%, 80% and 100% of the monthly plan.
               A hard limit for test projects, none for production
Why:           Ohio breaks the promise, and Stockholm lacks a service.
               Ireland and Frankfurt are both close enough, and
               Ireland is cheaper
Consequences:  If the whole region fails, Encore is down.
               A runaway cost in production needs a person to stop it
Revisit when:  More than 20% of visitors come from outside Europe,
               or the availability target rises above 99.95%
```

The regions here have the practice numbers from the exercise. Notice the line about a hard limit. Test and production get different answers, because the cost of a pause is different.
