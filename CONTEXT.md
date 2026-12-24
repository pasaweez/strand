# Strand

A link shortener, built in public by pasaweez. Custom domains, QR codes and analytics reports are planned, not built. This glossary fixes the words used across docs, issues and code.

## Core

**Workspace**:
The owner of Links, Custom domains and a Plan. At launch, one person has exactly one Workspace.
_Avoid_: account, team, organization

**New Workspace**:
A Workspace in its first 7 days. It may create at most 20 Links in any rolling hour and 100 in any rolling day, whatever its Plan; Links created and later deleted still count.
_Avoid_: new account, trial

**Link**:
A short address on a Link host that redirects to one destination URL and can be printed as a QR code.
_Avoid_: short URL, URL

**Plan**:
The package a Workspace is on (Free, Starter, Pro, Agency). It sets its limits. At launch, only Free is in use.
_Avoid_: tier, subscription, package

## Hosts

**Short domain**:
A Strand-owned host shared by every Workspace's Links; the default Link host.
_Avoid_: domain, default domain

**Custom domain**:
A hostname a Workspace owns and connects to Strand by CNAME.
_Avoid_: domain, own domain, branded domain

**Root URL**:
Where a Custom domain's bare address (the host with no slug) sends visitors, if its Workspace set one. It is not a Link: visits to it are not Clicks. Without one, the bare address shows not found.
_Avoid_: root link, homepage redirect, domain redirect

**Link host**:
The host part of a Link: either a Short domain or a Custom domain. A Link is unique by Link host and slug.
_Avoid_: domain

## Analytics

**Click**:
One visit to a Link that Strand redirected, recorded every time, whatever the Plan.
_Avoid_: hit, visit

**Scan**:
A Click that came through a Link's QR code rather than the Link itself.
_Avoid_: QR click, QR visit

**Tracked click**:
A Click that the Workspace's Plan lets it see in reports for that month. Clicks past the monthly limit are still recorded but not shown.
_Avoid_: counted click, billable click

## Access for tools and agents

**API key**:
A secret a Workspace creates in the dashboard so a program can act on its Links. Named, shown in full once, revocable.
_Avoid_: token, secret, access key

**Connected app**:
An outside client, such as an AI assistant, that a Workspace's owner allowed to act on its Links by signing in and consenting. Revocable.
_Avoid_: integration, connector, OAuth grant

## Demand signals

**Upgrade intent**:
A signed-in Workspace choosing a paid Plan while payments are closed, recorded with the Plan, cycle, price shown and usage at that moment. It grants nothing.
_Avoid_: wishlist, pre-order, waitlist
