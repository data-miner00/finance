-- =============================================
-- Author:		<Author,,Name>
-- Create date: <Create Date,,>
-- Description:	<Description,,>
-- =============================================
CREATE PROCEDURE [dbo].[usp_AddTax]
	@Name NVARCHAR(50),
	@Amount MONEY,
	@Currency NCHAR(3),
	@Description NVARCHAR(255) = NULL
AS
BEGIN
	DECLARE @OutputTable TABLE (Id UNIQUEIDENTIFIER);
	SET NOCOUNT ON;

    INSERT INTO [dbo].[Taxes]
	(
		[Name],
		[Amount],
		[Currency],
		[Description]
	)
	OUTPUT inserted.Id INTO @OutputTable
	VALUES
	(
		@Name,
		@Amount,
		@Currency,
		@Description
	);

	SELECT
		l.[Id],
		[Name],
		[Description],
		[Amount],
		[Currency],
		[CreatedAt],
		[UpdatedAt]
	FROM [dbo].[Taxes] l
	JOIN @OutputTable r
	ON l.Id = r.Id;
END
