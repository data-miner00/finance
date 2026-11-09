-- =============================================
-- Author:		<Author,,Name>
-- Create date: <Create Date,,>
-- Description:	<Description,,>
-- =============================================
CREATE PROCEDURE [dbo].[usp_DangerouslySeriouslyCautiouslyPurgeAllData]
	@Confirm BIT
AS
BEGIN
	IF @Confirm = 1
	BEGIN
		PRINT 'Purging all data...'
		SET XACT_ABORT ON;
		BEGIN TRANSACTION;

		-- children
		-- TRUNCATE FROM [dbo].[Expenses] not work.
		DELETE FROM [dbo].[Expenses];
		DELETE FROM [dbo].[Incomes];

		-- parents
		DELETE FROM [dbo].[Accounts];
		DELETE FROM [dbo].[Categories];

		-- no foreign keys
		DELETE FROM dbo.PiggyBanks;
		DELETE FROM dbo.Recurrings;
		DELETE FROM dbo.Taxes;
		DELETE FROM dbo.Notifications;
		DELETE FROM dbo.Settings;
		DELETE FROM dbo.Profiles;
		DELETE FROM dbo.ServiceMetadata;

		COMMIT;

		PRINT 'Successfully purged all data. Please remember to seed back default categories and settings';
	END
	ELSE
		PRINT 'Nothing happened :)';
END
