-- =============================================
-- Author:		<Author,,Name>
-- Create date: <Create Date,,>
-- Description:	<Description,,>
-- =============================================
CREATE PROCEDURE [dbo].[usp_AddIncome]
	@Name NVARCHAR(50),
	@Amount MONEY,
	@Currency NCHAR(3),
	@Description NVARCHAR(255) = NULL,
	@AccountId UNIQUEIDENTIFIER = NULL,
	@ActionedAt DATETIME2(7) = NULL
AS
BEGIN
	DECLARE @OutputTable TABLE (Id UNIQUEIDENTIFIER);
	SET NOCOUNT ON;

    INSERT INTO [dbo].[Incomes]
	(
		[Name],
		[Amount],
		[Currency],
		[Description],
		[AccountId],
		[ActionedAt]
	)
	OUTPUT inserted.Id INTO @OutputTable
	VALUES
	(
		@Name,
		@Amount,
		@Currency,
		@Description,
		@AccountId,
		ISNULL(@ActionedAt, GETDATE())
	);

	SELECT
		l.[Id],
		l.[Name],
		l.[Description],
		l.[Amount],
		l.[Currency],
		l.[ActionedAt],
		l.[CreatedAt],
		l.[UpdatedAt],
		l.[AccountId],
		a.[Name] AS AccountName
	FROM [dbo].[Incomes] l
	JOIN @OutputTable r
	ON l.Id = r.Id
	LEFT OUTER JOIN [dbo].[Accounts] a ON l.[AccountId] = a.[Id];
END