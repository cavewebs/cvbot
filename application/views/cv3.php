<!DOCTYPE html>
<html>
<head>
	<title>
		
	</title>
</head>
<body>
	<table style="border: none; border-collapse: collapse;">
	<tbody>
		<tr style="height: 120pt;">
			<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
				<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;">
				  <strong>
					<span style="font-size: 20pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><?php echo ucfirst($biodata->f_name) ?>
					</span>
				  </strong>
				  <strong>
					 <span style="font-size: 24pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><br />
					 </span> 
					</strong>
					<strong>
						<span style="font-size: 24pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><?php echo ucfirst($biodata->l_name) ?>
						</span>
					</strong>
				</p>
				<p style="line-height: 1.2; margin-top: 3pt; margin-bottom: 0pt;">
					<strong>
						<span style="font-size: 16pt; font-family: Raleway; color: #f2511b; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><?php  if($summary){ echo ucfirst($summary->sm_title); } ?>
						</span>
					</strong>
				</p>
			</td>
			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">
			<h1 style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;">
				<strong>
					<span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($biodata->f_name).' '.ucfirst($biodata->l_name) ?>
					</span>
				</strong>
			</h1>
			<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;">
				<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo $contactDetails->cd_address ?>
				</span>
			</p>
			<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;">
				<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo ucfirst($contactDetails->cd_city).' - '.ucfirst($contactDetails->cd_state) .' '.$contactDetails->cd_zipcode.', '.ucfirst($contactDetails->cd_country); ?>
				</span>
			</p>
			<p style="line-height: 1.2; margin-top: 11pt; margin-bottom: 0pt;">
				<span style="font-size: 11pt; font-family: Lato; color: #d44500; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo $contactDetails->cd_phone?>
				</span>
			</p>
			<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;">
				<span style="font-size: 11pt; font-family: Lato; color: #d44500; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo $contactDetails->cd_email?>
				</span>
			</p>
			</td>
		</tr>
		
		<?php if($summary){ ?>
		<tr style="height: 72pt;">
		<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
		<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
		<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;"><strong><span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
			Summary
		</span></strong></h1>
		</td>
		<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">
		<p style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
			<?php echo ucfirst($summary->sm_info) ?>
		</span></p>
		</td>
		</tr>
		<?php }?>

		<?php if($skills){ ?>
		<tr>
			<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
				<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
				<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;"><strong><span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
				SKILLS
				</span></strong></h1>
			</td>
			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">
					
				<?php foreach($skills  as $skill){ ?>

				<p style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

								<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
									<?php echo ucfirst($skill->sk_name) ?>
								</span>
						
					</span>
				</p>
				<?php } ?>		
								
			</td>
		</tr>
		<?php }?>

		 <?php if($experiences){ ?>
		<tr style="margin-bottom: 5pt; padding-bottom: 5pt; ">
			<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
				<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
				<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;"><strong><span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Experience</span></strong></h1>
			</td>

			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">

			<?php foreach($experiences  as $experience){ ?>	

				<h2 style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;">
					<strong>
						<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($experience->e_employer); ?> / 
						</span>	
					</strong>
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo ucfirst($experience->e_jobtitle); ?>
					</span>
				</h2>
				<h3 style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #333333; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo $experience->e_startdate.' - '. $experience->e_enddate; ?> &nbsp;

					<?php echo ucfirst($experience->e_city).', '. ucfirst($experience->e_state); ?>
						
					</span>
				</h3>
				<?php $ep = explode(';', $experience->e_info);
							foreach ($ep as $key => $value) {
							if ($value!=NULL or $value !=''){?>
				<p style="line-height: 1.2; margin-top: 5pt; margin-bottom: 10pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
								<?php echo ucfirst(trim($value)); ?> 
					</span>
				</p>
				<?php }
				 }?>

			<?php }	?>

			</td>
		</tr>
		
		<?php } ?>

		<?php if($education){ ?>
		<tr>
			<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
				<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
				<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;"><strong><span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Education</span></strong></h1>
			</td>

			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">

			<?php foreach($education  as $sch){ ?>	

				<h2 style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;">
					<strong>
						<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($sch->ed_sch);?> / 
						</span>	
					</strong>
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($sch->ed_field);?>
					</span>
				</h2>
				<h3 style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt;"><span style="font-size: 11pt; font-family: Lato; color: #333333; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo ucfirst($sch->ed_deg);?> - <?php echo ucfirst($sch->ed_date_grad); ?>  &nbsp;<?php echo ucfirst($sch->ed_city).', '. ucfirst($sch->ed_state); ?></span>
				</h3>
					<?php $edu = explode(';', $sch->ed_info); 

						foreach ($edu as $key => $value) {
						if ($value!=NULL){?>
				<p style="line-height: 1.2; margin-top: 5pt; margin-bottom: 0pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
								<?php echo ucfirst(trim($value)) ?> 
					</span>
				</p>
					<?php } 
						}?>

			<?php }	?>

			</td>
		</tr>
		
		<?php } ?>

		<?php if($hobbies)
			{ ?>
			<tr>
				<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
				<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
				<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;"><strong><span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					HOBBIES
				</span></strong></h1>
			</td>
			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">
						<?php $i=90; foreach($hobbies  as $hobby){ 
							if ($hobby!=NULL){
								?>
								<p style="line-height: 1.38; margin-top: 6pt; margin-bottom: 0pt;">
					<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

								<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "><?php echo ucfirst($hobby->hob_name);?>
										</span>
						
					</span>
					</p>
					<?php
					} } ?>		
									
				</td>
			</tr>
			<?php } ?>



		<?php foreach($customSection  as $cust){ 
		if ($cust!=NULL){ ?>
		<tr>
			<td style="vertical-align: top; padding: 3.6pt 3.6pt 3.6pt 3.6pt;">
			<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 0pt;"><strong><span style="font-size: 13.999999999999998pt; font-family: Lato; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">ㅡ</span></strong></p>
			<h1 style="line-height: 1.38; margin-top: 4pt; margin-bottom: 0pt;">
				<strong>
					<span style="font-size: 12pt; font-family: Raleway; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

						<?php echo strtoupper($cust->cus_title);?> 
					
					</span>
				</strong>
			</h1>
			
			</td>
			<td style="vertical-align: top; padding: 5pt 5pt 5pt 5pt;">

			<?php $infList = explode(";", $cust->cus_info); foreach($infList  as $info){ 
			if ($info!=NULL){ ?>

			<p style="line-height: 1.2; margin-top: 6pt; margin-bottom: 0pt;">
				<span style="font-size: 11pt; font-family: Lato; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
					<?php echo ucfirst($info); ?>						
				</span>
			</p>
			 <?php } 
			 }?>

			</td>
		</tr>
		<?php } 
		 }?>
	</tbody>
	</table>
	<script type="text/javascript">
				function daga(gq){
					var q = gq;
					if (gq == 1){
						
							q = 2;
					}
					
					if (gq == 2){
						q = 4;
					}
					
					puyModal({title:'Choose CV Template',loadPage:'chose_design/'+q});
				}
				function dwnld(){
					// var f = __filename.split(__dirname+"/").pop();
						// alert(f);
						$.post("download/cv3",
						)

						.done(function(data){
						// console.log(data);
						// alert(data);
						var dat = JSON.parse(data)
						// alert(dat.nextUrl);
						var feedback = dat.feedback;           
						for (var i in feedback) {
						$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">' + feedback[i] + ' </p></div>').appendTo($('#sohbet'));
						};
						// if(dat.preview_link !==null){
						//      var did1 = "preview_cv/"+dat.preview_link;
						//      $('#prevWindow').attr("href", did1);  
						//     }
						$('#nextUrl').val(dat.nextUrl);
						$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
		  				})

			      		.fail(function(data){
			              // alert(data);
			             	$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">Am having some issues connecting to my server, please ensure you have an active connection </p></div>').appendTo($('#sohbet'));
			         		$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
			            });
			            $('#puyModal').modal('hide');
			            }		
	</script>
</body>
</html>